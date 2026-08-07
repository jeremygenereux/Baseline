import { describe, expect, it } from "vitest";

import {
  BILAN_MODULES,
  computeBilan,
  judgeMetric,
  type BilanInputs,
  type FollowedMetric,
} from "@/lib/rules/bilan";
import type { DayValue } from "@/lib/series";

const TODAY = "2026-08-05";

/** Une série plate : `days` jours consécutifs finissant à `end`, même valeur. */
function flat(end: string, days: number, value: number): DayValue[] {
  const out: DayValue[] = [];
  for (let i = 0; i < days; i++) {
    const d = new Date(Date.parse(`${end}T00:00:00Z`) - i * 86_400_000);
    out.push({ day: d.toISOString().slice(0, 10), value });
  }
  return out;
}

/** Période courante à `now`, période précédente à `before` — 7 j chacune. */
function twoPeriods(now: number, before: number): DayValue[] {
  return [...flat(TODAY, 7, now), ...flat("2026-07-29", 7, before)];
}

function inputs(series: Record<string, DayValue[]>, extra?: Partial<BilanInputs>): BilanInputs {
  return {
    period: "hebdo",
    today: TODAY,
    series: new Map(Object.entries(series)),
    weightCorridor: null,
    dueTests: [],
    ...extra,
  };
}

describe("le sens du mieux", () => {
  const rhr: FollowedMetric = {
    keys: ["resting_hr"], label: "FC de repos", unit: "bpm", decimals: 0, better: "baisse",
  };

  it("une FC de repos qui baisse est un progrès, qui monte un recul", () => {
    const down = judgeMetric(rhr, new Map([["resting_hr", twoPeriods(58, 64)]]), TODAY, 7);
    expect(down.verdict).toBe("amélioré");
    const up = judgeMetric(rhr, new Map([["resting_hr", twoPeriods(64, 58)]]), TODAY, 7);
    expect(up.verdict).toBe("dégradé");
  });

  it("sous le seuil de bruit, le verdict est stable — pas une tendance inventée", () => {
    const v = judgeMetric(rhr, new Map([["resting_hr", twoPeriods(60.5, 60)]]), TODAY, 7);
    expect(v.verdict).toBe("stable");
    expect(v.sentence).toContain("seuil de bruit");
  });

  it("sans données courantes, le verdict le dit au lieu de se taire", () => {
    const v = judgeMetric(rhr, new Map(), TODAY, 7);
    expect(v.verdict).toBe("sans données");
  });

  it("sans période précédente, on pose une référence au lieu de juger", () => {
    const v = judgeMetric(rhr, new Map([["resting_hr", flat(TODAY, 7, 60)]]), TODAY, 7);
    expect(v.verdict).toBe("neutre");
    expect(v.sentence).toContain("première période");
  });
});

describe("le couloir", () => {
  const poids: FollowedMetric = {
    keys: ["weight_kg"], label: "Poids", unit: "kg", decimals: 1, better: "couloir",
    corridor: { min: 72.5, max: 74.8, source: "test" },
  };

  it("se juge contre les bornes, pas contre la période précédente", () => {
    // Le poids MONTE (71 → 73) et c'est un progrès : il rentre dans le couloir.
    const v = judgeMetric(poids, new Map([["weight_kg", twoPeriods(73, 71)]]), TODAY, 7);
    expect(v.verdict).toBe("amélioré");
    expect(v.sentence).toContain("couloir");
  });

  it("s'éloigner du couloir est une dégradation, même en « perdant du poids »", () => {
    const v = judgeMetric(poids, new Map([["weight_kg", twoPeriods(70, 72)]]), TODAY, 7);
    expect(v.verdict).toBe("dégradé");
  });

  it("sans couloir défini, on décrit sans juger", () => {
    const sans = { ...poids, corridor: null };
    const v = judgeMetric(sans, new Map([["weight_kg", twoPeriods(70, 74)]]), TODAY, 7);
    expect(v.verdict).toBe("neutre");
  });
});

describe("clés alternatives", () => {
  it("prend la RMSSD quand elle existe, la SDNN sinon — jamais un mélange", () => {
    const m: FollowedMetric = {
      keys: ["hrv_rmssd", "hrv_sdnn"], label: "Variabilité", unit: "ms", decimals: 1, better: "hausse",
    };
    const sdnnSeul = judgeMetric(
      m, new Map([["hrv_sdnn", twoPeriods(60, 50)]]), TODAY, 7,
    );
    expect(sdnnSeul.key).toBe("hrv_sdnn");
    expect(sdnnSeul.verdict).toBe("amélioré");

    const deux = judgeMetric(
      m,
      new Map([
        ["hrv_rmssd", twoPeriods(80, 90)],
        ["hrv_sdnn", twoPeriods(60, 50)],
      ]),
      TODAY, 7,
    );
    expect(deux.key).toBe("hrv_rmssd");
    expect(deux.verdict).toBe("dégradé"); // la SDNN qui monte ne le masque pas
  });
});

describe("la régularité du coucher", () => {
  it("juge l'écart-type replié autour de minuit, pas l'heure moyenne", () => {
    const m = BILAN_MODULES.find((x) => x.key === "sommeil")!.metrics.find(
      (x) => x.bedtimeRegularity,
    )!;
    // Période courante : couchers erratiques. Précédente : réguliers.
    const erratique = [23, 1.5, 22.5, 0.5, 23.5, 2, 22].map((h, i) => ({
      day: flat(TODAY, 7, 0)[i].day, value: h,
    }));
    const regulier = flat("2026-07-29", 7, 23);
    const v = judgeMetric(
      m, new Map([["sleep_bedtime_hour", [...erratique, ...regulier]]]), TODAY, 7,
    );
    expect(v.verdict).toBe("dégradé");
    expect(v.now!).toBeGreaterThan(v.before!);
  });
});

describe("la synthèse", () => {
  it("choisit la plus forte amélioration et la plus forte dégradation", () => {
    const { wrapped } = computeBilan(
      inputs({
        resting_hr: twoPeriods(66, 60), // dégradé de 10 %
        hrv_sdnn: twoPeriods(66, 60), // amélioré de 10 %
        steps: twoPeriods(10500, 10000), // amélioré de 5 %
      }),
    );
    expect(wrapped.topGain!.key).toBe("hrv_sdnn");
    expect(wrapped.topLoss!.key).toBe("resting_hr");
  });

  it("annonce sa couverture au lieu de faire comme si tout était mesuré", () => {
    const { wrapped } = computeBilan(inputs({ resting_hr: twoPeriods(60, 60) }));
    expect(wrapped.coverage.measured).toBe(1);
    expect(wrapped.coverage.total).toBe(
      BILAN_MODULES.reduce((a, m) => a + m.metrics.length, 0),
    );
  });

  it("réclame le WHO-5 manquant en première étape", () => {
    const { wrapped } = computeBilan(inputs({}));
    expect(wrapped.nextSteps[0].text).toContain("WHO-5");
    expect(wrapped.nextSteps[0].href).toContain("wellbeing");
  });

  it("signale un WHO-5 sous 52 sans jouer au médecin", () => {
    const { wrapped } = computeBilan(inputs({ who5_score: twoPeriods(44, 60) }));
    const step = wrapped.nextSteps.find((s) => s.text.includes("52"))!;
    expect(step.text).toContain("parles-en à quelqu'un");
    expect(step.text).not.toMatch(/dépression|diagnost/i);
  });

  it("un module vide le dit plutôt que d'afficher un module vert", () => {
    const { modules } = computeBilan(inputs({}));
    const mental = modules.find((m) => m.key === "mental")!;
    expect(mental.headline).toContain("Aucune donnée");
    expect(mental.counts.sansDonnees).toBe(1);
  });

  it("relaie les tests en retard avec leur ancienneté", () => {
    const { wrapped } = computeBilan(
      inputs({}, {
        dueTests: [
          { label: "Tension artérielle", href: "/saisir?f=blood-pressure&bilan=1", daysAgo: 45 },
          { label: "Saut CMJ", href: "/saisir?f=jump&bilan=1", daysAgo: null },
        ],
      }),
    );
    const texts = wrapped.nextSteps.map((s) => s.text).join("\n");
    expect(texts).toContain("45 j");
    expect(texts).toContain("jamais fait");
  });
});
