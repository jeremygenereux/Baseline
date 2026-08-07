import { describe, expect, it } from "vitest";

import {
  FULL_WEIGHT_DAYS,
  MIN_WEIGHT,
  ZERO_WEIGHT_DAYS,
  countAbnormal,
  deviationFlag,
  evaluateReading,
  freshnessWeight,
  normalizeLabFlag,
  positionInRange,
  sortByConcern,
  type BiomarkerReading,
} from "@/lib/rules/biology";

function reading(over: Partial<BiomarkerReading> = {}): BiomarkerReading {
  return {
    code: "ldl",
    label: "LDL",
    category: "Lipides",
    value: 2.5,
    unit: "mmol/L",
    range: { low: null, high: 3.4 },
    rangeFromLab: true,
    optimal: { low: null, high: 2.0 },
    drawnOn: "2026-07-01",
    ageDays: 30,
    labFlag: null,
    ...over,
  };
}

describe("indicateur d'écart (§7.1)", () => {
  it("situe une valeur dans une plage fermée", () => {
    const range = { low: 3.9, high: 5.6 };
    expect(deviationFlag(4.5, range)).toBe("N");
    expect(deviationFlag(3.5, range)).toBe("AB");
    expect(deviationFlag(6.0, range)).toBe("AH");
  });

  it("distingue anormal et critique", () => {
    // Plage 3,9-5,6 : largeur 1,7 → marge critique 0,85.
    const range = { low: 3.9, high: 5.6 };
    expect(deviationFlag(6.4, range)).toBe("AH"); // +0,8
    expect(deviationFlag(6.5, range)).toBe("CH"); // +0,9
    expect(deviationFlag(3.1, range)).toBe("AB");
    expect(deviationFlag(3.0, range)).toBe("CB");
  });

  it("ne juge que le côté borné d'une plage ouverte", () => {
    // Le LDL n'a pas de borne basse utile, le HDL pas de borne haute.
    expect(deviationFlag(0.5, { low: null, high: 3.4 })).toBe("N");
    expect(deviationFlag(4.0, { low: null, high: 3.4 })).toBe("AH");
    expect(deviationFlag(3.0, { low: 1.0, high: null })).toBe("N");
    expect(deviationFlag(0.7, { low: 1.0, high: null })).toBe("AB");
  });

  it("ne se prononce pas sans plage", () => {
    expect(deviationFlag(42, { low: null, high: null })).toBe("N");
  });

  it("situe la position dans la plage, ou rien si elle est ouverte", () => {
    expect(positionInRange(4.75, { low: 3.9, high: 5.6 })).toBeCloseTo(0.5, 2);
    expect(positionInRange(2.0, { low: null, high: 3.4 })).toBeNull();
  });
});

describe("fraîcheur d'un bilan", () => {
  it("pèse plein jusqu'à six mois", () => {
    expect(freshnessWeight(0)).toBe(1);
    expect(freshnessWeight(FULL_WEIGHT_DAYS)).toBe(1);
  });

  it("décote ensuite, sans jamais tomber à zéro", () => {
    expect(freshnessWeight(FULL_WEIGHT_DAYS + 1)).toBeLessThan(1);
    expect(freshnessWeight(ZERO_WEIGHT_DAYS)).toBe(MIN_WEIGHT);
    expect(freshnessWeight(5000)).toBe(MIN_WEIGHT);
    // Un vieux bilan reste une donnée : il pèse moins, il ne disparaît pas.
    expect(freshnessWeight(5000)).toBeGreaterThan(0);
  });

  it("décroît de façon monotone", () => {
    let previous = 1;
    for (let d = 0; d <= 900; d += 30) {
      const w = freshnessWeight(d);
      expect(w).toBeLessThanOrEqual(previous + 1e-9);
      previous = w;
    }
  });
});

describe("évaluation d'un résultat", () => {
  it("distingue « hors cible » de « anormal »", () => {
    // LDL 2,5 : normal cliniquement (< 3,4) mais au-dessus de la cible 2,0.
    const r = evaluateReading(reading());
    expect(r.flag).toBe("N");
    expect(r.outsideOptimal).toBe(true);
  });

  it("ne marque pas « hors cible » une valeur déjà anormale", () => {
    const r = evaluateReading(reading({ value: 4.2 }));
    expect(r.flag).toBe("AH");
    expect(r.outsideOptimal).toBe(false);
  });

  it("signale un désaccord avec le drapeau du laboratoire", () => {
    const agree = evaluateReading(reading({ value: 4.2, labFlag: "H" }));
    expect(agree.disagreesWithLab).toBe(false);

    // Le labo dit normal, notre plage dit anormal : à regarder de près.
    const disagree = evaluateReading(reading({ value: 4.2, labFlag: "N" }));
    expect(disagree.disagreesWithLab).toBe(true);
  });

  it("comprend les drapeaux imprimés par les labos", () => {
    expect(normalizeLabFlag("H")).toBe("AH");
    expect(normalizeLabFlag("bas")).toBe("AB");
    expect(normalizeLabFlag("LL")).toBe("CB");
    expect(normalizeLabFlag("")).toBeNull();
    expect(normalizeLabFlag("???")).toBeNull();
  });

  it("porte la fraîcheur sur chaque résultat", () => {
    expect(evaluateReading(reading({ ageDays: 30 })).freshness).toBe("récent");
    expect(evaluateReading(reading({ ageDays: 900 })).freshness).toBe("périmé");
    expect(evaluateReading(reading({ ageDays: 400 })).weight).toBeLessThan(1);
  });
});

describe("tri par préoccupation", () => {
  it("remonte les critiques, puis les anormaux, puis les hors-cible", () => {
    const readings = [
      evaluateReading(reading({ code: "a", label: "A", value: 2.5 })), // N hors cible
      evaluateReading(reading({ code: "b", label: "B", value: 4.0 })), // AH
      evaluateReading(reading({ code: "c", label: "C", value: 6.0 })), // CH
      evaluateReading(reading({ code: "d", label: "D", value: 1.5 })), // N dans la cible
    ];
    expect(sortByConcern(readings).map((r) => r.code)).toEqual(["c", "b", "a", "d"]);
  });

  it("compte les anomalies, pas les écarts à la cible", () => {
    const readings = [
      evaluateReading(reading({ value: 2.5 })), // N hors cible
      evaluateReading(reading({ value: 4.0 })), // AH
    ];
    expect(countAbnormal(readings)).toBe(1);
  });
});
