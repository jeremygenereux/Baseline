import { describe, expect, it } from "vitest";

import {
  IMPERIAL,
  METRIC,
  convert,
  formatEnergy,
  formatForce,
  formatHeight,
  formatMass,
  formatTemp,
  formatVolume,
  parseHeightToCm,
} from "@/lib/units";

describe("système d'unités", () => {
  it("convertit la masse dans les deux sens sans dérive", () => {
    expect(convert.massFromKg(74.3, "lb")).toBeCloseTo(163.8035, 3);
    expect(convert.massToKg(163.8035, "lb")).toBeCloseTo(74.3, 3);
    expect(convert.massToKg(convert.massFromKg(74.3, "lb"), "lb")).toBeCloseTo(74.3, 10);
  });

  it("laisse le SI intact quand la préférence est métrique", () => {
    expect(convert.massFromKg(74.3, "kg")).toBe(74.3);
    expect(convert.tempFromC(40, "C")).toBe(40);
    expect(convert.distanceFromKm(5.09, "km")).toBe(5.09);
  });

  it("formate la masse selon la préférence", () => {
    expect(formatMass(74.3, METRIC).text).toBe("74,3 kg");
    expect(formatMass(74.3, IMPERIAL).text).toBe("163,8 lb");
    expect(formatMass(null, METRIC).text).toBe("— kg");
  });

  it("formate la taille en pieds et pouces", () => {
    expect(formatHeight(172.5, METRIC).text).toBe("172,5 cm");
    expect(formatHeight(172.5, IMPERIAL).text).toBe("5′ 8″");
    // 182,88 cm = exactement 6 pieds
    expect(formatHeight(182.88, IMPERIAL).text).toBe("6′ 0″");
  });

  it("ne rend jamais 12 pouces : ça fait un pied de plus", () => {
    // 181,5 cm ≈ 5 pi 11,5 po → arrondi à 6 pi 0 po, pas 5 pi 12 po
    expect(formatHeight(181.5, IMPERIAL).text).toBe("5′ 11″");
    expect(formatHeight(182.7, IMPERIAL).text).toBe("6′ 0″");
  });

  it("relit une taille saisie en pieds et pouces", () => {
    expect(parseHeightToCm({ feet: "5", inches: "8" }, IMPERIAL)).toBeCloseTo(172.72, 2);
    expect(parseHeightToCm({ cm: "172,5" }, METRIC)).toBeCloseTo(172.5, 2);
    expect(parseHeightToCm({ cm: "" }, METRIC)).toBeNull();
  });

  it("convertit température, volume et énergie", () => {
    expect(formatTemp(40, IMPERIAL).text).toBe("104,0 °F");
    expect(convert.tempToC(104, "F")).toBeCloseTo(40, 10);
    expect(formatVolume(750, METRIC).text).toBe("750 mL");
    expect(formatVolume(750, IMPERIAL).text).toBe("25,4 oz");
    expect(formatEnergy(2500, METRIC).text).toBe("2500 kcal");
    expect(formatEnergy(2500, { ...METRIC, energy: "kJ" }).text).toBe("10460 kJ");
  });

  it("garde la force en newtons quelle que soit la préférence", () => {
    // Les seuils du §5 et la littérature citée sont en newtons.
    expect(formatForce(1008).text).toBe("1008 N");
    expect(formatForce(null).text).toBe("— N");
  });

  it("préserve les seuils du moteur : ils restent en SI", () => {
    // Une conversion d'affichage ne doit jamais toucher la valeur comparée.
    const stored = 74.3;
    const shown = convert.massFromKg(stored, "lb");
    expect(shown).not.toBe(stored);
    expect(convert.massToKg(shown, "lb")).toBeCloseTo(stored, 10);
  });
});
