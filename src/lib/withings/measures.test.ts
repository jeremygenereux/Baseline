import { describe, expect, it } from "vitest";

import { METRIC_BY_KEY } from "@/lib/health-import/catalog";
import {
  DELIBERATELY_UNMAPPED,
  MEASURE_TYPES,
  civilDay,
  convertGroups,
  roundFor,
  type MeasureGroup,
} from "@/lib/withings/measures";

const TZ = "America/Toronto";

/** 2026-08-01 07:02 heure de Montréal. */
const MORNING = Math.floor(Date.UTC(2026, 7, 1, 11, 2) / 1000);
/** Le même jour, 21 h 30 heure de Montréal — soit le 2 août en UTC. */
const EVENING = Math.floor(Date.UTC(2026, 7, 2, 1, 30) / 1000);

function group(over: Partial<MeasureGroup> = {}): MeasureGroup {
  return {
    grpid: 1,
    attrib: 0,
    date: MORNING,
    category: 1,
    measures: [{ value: 74300, type: 1, unit: -3 }],
    ...over,
  };
}

describe("valeur et unité", () => {
  it("applique l'exposant décimal", () => {
    // 74300 × 10⁻³ = 74,3 kg. L'API transmet des entiers pour éviter les flottants.
    const { measures } = convertGroups([group()], TZ);
    expect(measures[0].value).toBeCloseTo(74.3, 10);
    expect(measures[0].metric).toBe("body_mass");
  });

  it("gère un exposant positif", () => {
    const { measures } = convertGroups(
      [group({ measures: [{ value: 12, type: 10, unit: 1 }] })],
      TZ,
    );
    expect(measures[0].value).toBe(120);
    expect(measures[0].metric).toBe("bp_systolic");
  });

  it("arrondit sans traîner de flottant", () => {
    expect(roundFor("body_mass", 74.30000000000001)).toBe(74.3);
    expect(roundFor("bp_systolic", 120.4)).toBe(120);
  });
});

describe("jour civil", () => {
  it("place une pesée du soir au bon jour local", () => {
    // 21 h 30 à Montréal, c'est déjà le lendemain en UTC. Lire la date en UTC
    // décalerait la mesure d'une journée.
    expect(civilDay(EVENING, TZ)).toBe("2026-08-01");
    expect(civilDay(MORNING, TZ)).toBe("2026-08-01");
  });
});

describe("garde-fous", () => {
  it("écarte les objectifs, qui ne sont pas des mesures", () => {
    // Withings range le poids cible dans le même flux que les pesées.
    const { measures, skipped } = convertGroups(
      [group({ category: 2, measures: [{ value: 70000, type: 1, unit: -3 }] })],
      TZ,
    );
    expect(measures).toHaveLength(0);
    expect(skipped[0].reason).toContain("objectif");
    expect(skipped[0].count).toBe(1);
  });

  it("écarte une mesure dont la balance ignore le propriétaire", () => {
    // Sur un pèse-personne partagé, elle peut être celle de quelqu'un d'autre.
    const { measures, skipped } = convertGroups([group({ attrib: 1 })], TZ);
    expect(measures).toHaveLength(0);
    expect(skipped[0].reason).toContain("incertaine");
  });

  it("garde les mesures attribuées avec certitude", () => {
    for (const attrib of [0, 2, 5, 7, 8]) {
      expect(convertGroups([group({ attrib })], TZ).measures).toHaveLength(1);
    }
  });

  it("recense un type inconnu au lieu de le jeter en silence", () => {
    const { measures, unknownTypes } = convertGroups(
      [group({ measures: [{ value: 42, type: 9999, unit: 0 }] })],
      TZ,
    );
    // Le code seul ne dit rien : on garde un échantillon de valeur, parce que
    // c'est lui qui permet de reconnaître la mesure dans l'app Withings.
    expect(measures).toHaveLength(0);
    expect(unknownTypes).toEqual([
      { type: 9999, count: 1, sample: 42, lastDay: "2026-08-01" },
    ]);
  });
});

describe("plusieurs mesures le même jour", () => {
  it("retient la plus récente, pas leur moyenne", () => {
    // Deux montées sur la balance : avant et après le petit-déjeuner. Les
    // moyenner produirait un poids qui n'a jamais existé.
    const { measures } = convertGroups(
      [
        group({ date: MORNING, measures: [{ value: 74300, type: 1, unit: -3 }] }),
        group({ date: EVENING, measures: [{ value: 75100, type: 1, unit: -3 }] }),
      ],
      TZ,
    );
    expect(measures).toHaveLength(1);
    expect(measures[0].value).toBeCloseTo(75.1, 10);
  });

  it("ne mélange pas deux mesures différentes du même groupe", () => {
    const { measures } = convertGroups(
      [
        group({
          measures: [
            { value: 74300, type: 1, unit: -3 },
            { value: 152, type: 6, unit: -1 },
            { value: 631, type: 5, unit: -1 },
          ],
        }),
      ],
      TZ,
    );
    expect(measures.map((m) => m.metric).sort()).toEqual([
      "body_fat_pct",
      "body_mass",
      "lean_mass",
    ]);
    expect(measures.find((m) => m.metric === "body_fat_pct")!.value).toBeCloseTo(15.2, 10);
  });
});

describe("catalogue de correspondance", () => {
  it("ne confond pas le pouls de la balance avec la FC de repos", () => {
    // Le premier est un relevé debout pendant la pesée ; le second se mesure
    // au sommeil. Les confondre fausserait la composante récupération du HRI.
    expect(MEASURE_TYPES[11]).toBe("scale_pulse");
    expect(Object.values(MEASURE_TYPES)).not.toContain("resting_hr");
  });

  it("couvre la composition corporelle complète de la balance", () => {
    for (const metric of [
      "body_mass",
      "lean_mass",
      "fat_mass",
      "muscle_mass",
      "bone_mass",
      "hydration_kg",
      "body_fat_pct",
    ]) {
      expect(Object.values(MEASURE_TYPES)).toContain(metric);
    }
  });

  it("suit la table officielle des meastype, pas des déductions", () => {
    // Les cinq codes déduits des valeurs réelles avant publication de la table
    // s'y sont révélés exacts. Ce test les fige : ils ne se re-devinent plus.
    const officiel: Record<number, string> = {
      1: "body_mass",
      5: "lean_mass",
      6: "body_fat_pct",
      8: "fat_mass",
      9: "bp_diastolic",
      10: "bp_systolic",
      54: "spo2",
      71: "body_temp",
      73: "skin_temp",
      76: "muscle_mass",
      77: "hydration_kg",
      88: "bone_mass",
      91: "pulse_wave_velocity",
      123: "vo2max",
      135: "ecg_qrs_ms",
      136: "ecg_pr_ms",
      137: "ecg_qt_ms",
      138: "ecg_qtc_ms",
      155: "vascular_age",
      167: "nerve_health_feet",
      168: "extracellular_water",
      169: "intracellular_water",
      170: "visceral_fat",
      196: "nerve_response_score",
      226: "basal_metabolic_rate",
      227: "metabolic_age",
      229: "skin_conductance",
    };
    for (const [code, metric] of Object.entries(officiel)) {
      expect(MEASURE_TYPES[Number(code)], `code ${code}`).toBe(metric);
    }
  });

  it("ne lit ni les codes catégoriels ni le segmentaire", () => {
    // 130 et 139 sont des résultats de fibrillation : des codes, pas des points
    // sur une échelle. Une série les relierait par une courbe qui ne veut rien
    // dire. 173-175 arrivent cinq fois par séance, un segment chacune.
    for (const code of [4, 12, 130, 139, 173, 174, 175]) {
      expect(MEASURE_TYPES[code], `code ${code}`).toBeUndefined();
      expect(DELIBERATELY_UNMAPPED[code], `code ${code}`).toBeTruthy();
    }
  });

  it("n'écrit jamais sous un nom absent du catalogue", () => {
    // C'est la garantie contre le mensonge silencieux : un code mappé vers une
    // clé inexistante produirait une ligne que plus aucun écran ne sait nommer.
    for (const metric of Object.values(MEASURE_TYPES)) {
      expect(METRIC_BY_KEY.has(metric), metric).toBe(true);
    }
  });

  it("garde les cinq valeurs segmentaires dans l'ordre, pour pouvoir les nommer", () => {
    // L'exclusion du segmentaire est provisoire, pas définitive : l'API répète
    // le même code une fois par segment sans dire lequel. Cinq valeurs
    // ordonnées se reconnaissent — un tronc pèse sept fois un bras — et se
    // comparent aux segments déjà saisis à la main.
    const { excludedTypes } = convertGroups(
      [
        {
          grpid: 7,
          attrib: 0,
          date: 1_754_000_000,
          category: 1,
          measures: [28.56, 3.76, 3.84, 10.95, 10.73].map((v) => ({
            value: Math.round(v * 100),
            type: 175,
            unit: -2,
          })),
        },
      ],
      "America/Toronto",
    );
    const seg = excludedTypes.find((e) => e.type === 175)!;
    expect(seg.count).toBe(5);
    expect(seg.samples).toHaveLength(5);
    expect(seg.samples[0]).toBeCloseTo(28.56, 10);
    expect(seg.samples[2]).toBeCloseTo(3.84, 10);
    // Et rien n'est écrit sous un nom qui prétendrait décrire le corps entier.
    expect(convertGroups([], "UTC").measures).toHaveLength(0);
  });

  it("laisse 197 et 198 remonter comme inconnus, avec leur preuve", () => {
    // Ils ne figurent dans aucune table publiée. Tant qu'ils ne sont pas
    // identifiés, l'import les compte et montre un échantillon plutôt que de
    // les ranger sous un nom plausible.
    const { measures, unknownTypes } = convertGroups(
      [
        {
          grpid: 1,
          attrib: 0,
          date: 1_754_000_000,
          category: 1,
          measures: [
            { value: 742, type: 197, unit: -1 },
            { value: 31, type: 198, unit: 0 },
          ],
        },
      ],
      "America/Toronto",
    );
    expect(measures).toHaveLength(0);
    expect(unknownTypes.map((u) => u.type).sort((a, b) => a - b)).toEqual([197, 198]);
    expect(unknownTypes.find((u) => u.type === 197)!.sample).toBeCloseTo(74.2, 10);
  });
});
