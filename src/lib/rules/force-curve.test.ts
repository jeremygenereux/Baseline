import { describe, expect, it } from "vitest";

import { ONSET_WINDOW_S, reconstructForceCurve } from "@/lib/rules/force-curve";
import { ISOMETRIC_2026_08_01 } from "@/lib/fixtures/reference-2026-08";
import type { IsometricTest } from "@/lib/types";

const IMTP = ISOMETRIC_2026_08_01[0];

/** Aire sous la portion mesurée, par la méthode des trapèzes. */
function area(points: { t: number; force: number }[]): number {
  let sum = 0;
  for (let i = 1; i < points.length; i++) {
    sum += ((points[i].force + points[i - 1].force) / 2) * (points[i].t - points[i - 1].t);
  }
  return sum;
}

describe("reconstruction de courbe force-temps (§6.3)", () => {
  it("restitue exactement l'impulsion et la RFD mesurées", () => {
    const curve = reconstructForceCurve(IMTP)!;
    expect(area(curve.measured)).toBeCloseTo(IMTP.impulse100ms!, 6);

    const first = curve.measured[0];
    const last = curve.measured[curve.measured.length - 1];
    expect((last.force - first.force) / ONSET_WINDOW_S).toBeCloseTo(IMTP.rfd100ms!, 6);
  });

  it("chiffre la pré-tension du test du 1er août", () => {
    const curve = reconstructForceCurve(IMTP)!;
    // 5,01 N·s sur 100 ms = 50,1 N de force moyenne, dont seulement 65,8 N de
    // montée : l'essai partait déjà sous tension.
    expect(curve.preTensionN).toBeCloseTo(17.18, 2);
  });

  it("atteint le pic exactement au temps mesuré", () => {
    const curve = reconstructForceCurve(IMTP)!;
    const end = curve.interpolated[curve.interpolated.length - 1];
    expect(end.t).toBeCloseTo(IMTP.timeToPeakS!, 6);
    expect(end.force).toBeCloseTo(IMTP.peakForceN, 6);
  });

  it("sépare la portion mesurée de la portion interpolée", () => {
    const curve = reconstructForceCurve(IMTP)!;
    expect(curve.measured[curve.measured.length - 1].t).toBeCloseTo(ONSET_WINDOW_S, 9);
    expect(curve.interpolated[0].t).toBeCloseTo(ONSET_WINDOW_S, 9);
  });

  it("distingue une montée explosive d'une rampe", () => {
    const explosive: IsometricTest = {
      ...IMTP,
      id: "explosif",
      peakForceN: 1400,
      timeToPeakS: 3.0,
      impulse100ms: 42,
      rfd100ms: 4200,
    };
    const fast = reconstructForceCurve(explosive)!;
    const slow = reconstructForceCurve(IMTP)!;

    // À 100 ms, l'essai explosif a déjà produit bien plus de force.
    const at100 = (c: typeof fast) => c.measured[c.measured.length - 1].force;
    expect(at100(fast)).toBeGreaterThan(at100(slow) * 6);
    expect(fast.timeToPeakS).toBeLessThan(slow.timeToPeakS / 3);
  });

  it("ne trace rien plutôt que d'inventer une courbe", () => {
    expect(reconstructForceCurve({ ...IMTP, impulse100ms: null })).toBeNull();
    expect(reconstructForceCurve({ ...IMTP, rfd100ms: null })).toBeNull();
    expect(reconstructForceCurve({ ...IMTP, timeToPeakS: 0.05 })).toBeNull();
  });
});
