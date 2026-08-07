import { describe, expect, it } from "vitest";

import { seriesKey, type Hypothesis } from "@/lib/rules/hypotheses";
import {
  evaluateHypotheses,
  sortFindings,
  summarize,
  type SeriesData,
} from "@/lib/rules/links";

const DAYS = 90;

function days(n = DAYS): string[] {
  const start = Date.UTC(2026, 4, 1);
  return Array.from({ length: n }, (_, i) =>
    new Date(start + i * 86_400_000).toISOString().slice(0, 10),
  );
}

function noise(n: number, seed: number): number[] {
  const out: number[] = [];
  let s = seed;
  for (let i = 0; i < n; i++) {
    s = (s * 1103515245 + 12345) % 2147483648;
    out.push(s / 2147483648);
  }
  return out;
}

function series(values: number[], n = DAYS): Map<string, number> {
  const d = days(n);
  return new Map(values.map((v, i) => [d[i], v]));
}

const HYP: Hypothesis = {
  id: "test",
  from: { source: "sleep", key: "totalMin" },
  fromLabel: "Durée de sommeil",
  to: { source: "metric", key: "hrv_sdnn" },
  toLabel: "VFC du matin",
  lagDays: 0,
  expected: "positive",
  rationale: "hypothèse d'essai",
  family: "sommeil",
};

function dataWith(from: number[], to: number[], n = DAYS): SeriesData {
  return new Map([
    [seriesKey(HYP.from), series(from, n)],
    [seriesKey(HYP.to), series(to, n)],
  ]);
}

describe("verdicts", () => {
  it("retient un lien réel dans le sens attendu", () => {
    const sleep = noise(DAYS, 11).map((v) => 360 + v * 120);
    const hrv = sleep.map((s, i) => s * 0.12 + noise(DAYS, 77)[i] * 4);
    const [f] = evaluateHypotheses(dataWith(sleep, hrv), [HYP]);

    expect(f.verdict).toBe("retenu");
    expect(f.association!.direction).toBe("positive");
    expect(f.sentence).toContain("variation partagée");
    // Les libellés sont cités, pas fléchis : aucune règle simple ne devine le
    // genre d'une étiquette libre.
    expect(f.sentence).toContain("Quand « Durée de sommeil » augmente");
    expect(f.sentence).toContain("« VFC du matin » augmente aussi");
  });

  it("signale un lien qui va à l'envers de l'attendu", () => {
    // C'est le résultat le plus instructif : soit l'hypothèse est fausse, soit
    // la mesure ne dit pas ce qu'on croit.
    const sleep = noise(DAYS, 11).map((v) => 360 + v * 120);
    const hrv = sleep.map((s, i) => -s * 0.12 + noise(DAYS, 77)[i] * 4);
    const [f] = evaluateHypotheses(dataWith(sleep, hrv), [HYP]);

    expect(f.verdict).toBe("contraire");
    expect(f.association!.direction).toBe("négative");
  });

  it("ne conclut rien sur du bruit, et le dit sans prétendre à une absence", () => {
    const [f] = evaluateHypotheses(dataWith(noise(DAYS, 3), noise(DAYS, 909)), [HYP]);
    expect(f.verdict).toBe("non concluant");
    expect(f.sentence).toContain("Absence de preuve n'est pas preuve d'absence");
  });

  it("refuse de se prononcer sous le minimum de jours", () => {
    const [f] = evaluateHypotheses(dataWith(noise(10, 3), noise(10, 9), 10), [HYP]);
    expect(f.verdict).toBe("données insuffisantes");
    expect(f.association).toBeNull();
    expect(f.pairs).toBe(10);
  });

  it("écarte un lien réel mais négligeable", () => {
    // Un ρ de 0,1 sur trois mois n'explique que 1 % de la variation : le
    // rapporter donnerait un signal là où il n'y a qu'un frémissement.
    const x = noise(DAYS, 5);
    const y = x.map((v, i) => v * 0.1 + noise(DAYS, 400)[i]);
    const [f] = evaluateHypotheses(dataWith(x, y), [HYP]);
    expect(["non concluant", "retenu"]).toContain(f.verdict);
    if (f.verdict === "retenu") expect(f.association!.strength).not.toBe("négligeable");
  });

  it("ne teste rien quand une série manque à l'appel", () => {
    const partial: SeriesData = new Map([[seriesKey(HYP.from), series(noise(DAYS, 1))]]);
    const [f] = evaluateHypotheses(partial, [HYP]);
    expect(f.verdict).toBe("données insuffisantes");
    expect(f.pairs).toBe(0);
  });
});

describe("décalage temporel", () => {
  it("cherche l'effet le lendemain quand l'hypothèse le demande", () => {
    const lagged: Hypothesis = { ...HYP, id: "lag", lagDays: 1 };
    // `to` reproduit `from` décalé d'un jour : le lien n'existe qu'avec le décalage.
    const from = noise(DAYS, 21);
    const to = [0, ...from.slice(0, -1)];

    const [avec] = evaluateHypotheses(dataWith(from, to), [lagged]);
    const [sans] = evaluateHypotheses(dataWith(from, to), [HYP]);

    expect(avec.verdict).toBe("retenu");
    expect(avec.association!.rho).toBeGreaterThan(0.9);
    expect(sans.verdict).toBe("non concluant");
  });
});

describe("correction sur le lot", () => {
  it("ne retient rien quand vingt hypothèses portent sur du bruit", () => {
    // Le test qui protège de la pêche aux corrélations à l'échelle de l'app.
    const hypotheses: Hypothesis[] = Array.from({ length: 20 }, (_, k) => ({
      ...HYP,
      id: `h${k}`,
      from: { source: "metric", key: `x${k}` },
      to: { source: "metric", key: `y${k}` },
    }));
    const data: SeriesData = new Map();
    for (let k = 0; k < 20; k++) {
      data.set(`metric:x${k}`, series(noise(DAYS, 13 + k * 17)));
      data.set(`metric:y${k}`, series(noise(DAYS, 877 + k * 23)));
    }

    const findings = evaluateHypotheses(data, hypotheses);
    expect(findings.filter((f) => f.verdict === "retenu")).toHaveLength(0);
    expect(findings.filter((f) => f.verdict === "contraire")).toHaveLength(0);
    expect(summarize(findings).tested).toBe(20);
  });

  it("ne compte pas dans la correction les hypothèses non testées", () => {
    // Une hypothèse écartée faute de données n'a pas été testée : la faire
    // entrer dans le dénominateur pénaliserait les autres sans raison.
    const withData: Hypothesis = { ...HYP, id: "avec" };
    const without: Hypothesis = {
      ...HYP,
      id: "sans",
      from: { source: "metric", key: "absent" },
    };
    const x = noise(DAYS, 11);
    const y = x.map((v, i) => v * 3 + noise(DAYS, 61)[i] * 0.2);

    const findings = evaluateHypotheses(dataWith(x, y), [withData, without]);
    const s = summarize(findings);
    expect(s.tested).toBe(1);
    expect(s.insuffisants).toBe(1);
    // Seule testée du lot : sa valeur q vaut sa valeur p.
    const retenu = findings.find((f) => f.hypothesis.id === "avec")!;
    expect(retenu.association!.q).toBeCloseTo(retenu.association!.p, 12);
  });
});

describe("mise en ordre", () => {
  it("remonte les résultats contraires devant les résultats attendus", () => {
    const findings = sortFindings([
      { hypothesis: HYP, verdict: "non concluant", association: null, pairs: 30, sentence: "" },
      { hypothesis: HYP, verdict: "retenu", association: null, pairs: 30, sentence: "" },
      { hypothesis: HYP, verdict: "contraire", association: null, pairs: 30, sentence: "" },
      { hypothesis: HYP, verdict: "données insuffisantes", association: null, pairs: 3, sentence: "" },
    ]);
    expect(findings.map((f) => f.verdict)).toEqual([
      "contraire",
      "retenu",
      "non concluant",
      "données insuffisantes",
    ]);
  });
});
