import { describe, expect, it } from "vitest";
import {
  coefficientOfVariationPct,
  preventiveBlockForMaxTest,
  validateAerobicTest,
  validateIsometricAttempt,
  validateIsometricSession,
  type IsometricValidityContext,
} from "@/lib/rules/validity";
import {
  ISOMETRIC_2026_08_01,
  LEGER_2026_08_01,
  PROFILE,
  RHR_2026_08_01,
  SCAN_2026_08_02,
} from "@/lib/fixtures/reference-2026-08";
import type { IsometricTest } from "@/lib/types";

const CTX_2026_08_01: IsometricValidityContext = {
  rhrToday: RHR_2026_08_01, // 67,5 contre un baseline de 58
  rhrBaseline: PROFILE.hrRestBase,
  lastValidSetupIdByType: {},
  lastBodyScanWeightKg: SCAN_2026_08_02.weightKg,
};

/** Contexte neutre : aucune porte contextuelle ne se déclenche. */
const CTX_CLEAN: IsometricValidityContext = {
  rhrToday: 57,
  rhrBaseline: 58,
  lastValidSetupIdByType: {},
  lastBodyScanWeightKg: 74.3,
};

function goodAttempt(over: Partial<IsometricTest> = {}): IsometricTest {
  return {
    id: "ok",
    performedAt: "2026-08-10T16:00:00-04:00",
    testType: "imtp",
    side: "bilateral",
    attemptNo: 1,
    setupId: "setup-imtp-a",
    peakForceN: 1400,
    rfd100ms: 4200,
    timeToPeakS: 3.1,
    impulse100ms: 42,
    relativeForcePct: 192,
    testDurationS: 10,
    bodyweightKg: 74.3,
    ...over,
  };
}

// ═══════════════════════════════════════════════════════════════
// Critère d'acceptation §11
// ═══════════════════════════════════════════════════════════════

describe("jeu de test de référence — 1er août 2026 (§9)", () => {
  it("sort les trois tests isométriques invalides avec V_RAMP et V_ONSET", () => {
    const results = validateIsometricSession(ISOMETRIC_2026_08_01, CTX_2026_08_01);

    expect(results).toHaveLength(3);
    for (const r of results) {
      expect(r.validity.isValid).toBe(false);
      expect(r.validity.flagIds).toContain("V_RAMP");
      expect(r.validity.flagIds).toContain("V_ONSET");
    }
  });

  it("nomme le motif exact de chaque porte", () => {
    const imtp = ISOMETRIC_2026_08_01[0];
    const { flags } = validateIsometricAttempt(imtp, CTX_2026_08_01);

    expect(flags.find((f) => f.id === "V_RAMP")?.message).toBe(
      "Montée trop lente (10,12 s). Le pic doit arriver en 2-4 s. " +
        "Tu as monté progressivement au lieu d'exploser.",
    );
    expect(flags.find((f) => f.id === "V_ONSET")?.message).toContain(
      "que la pré-tension",
    );
  });

  it("lève aussi V_ILLNESS — FC repos 67,5 contre un baseline de 58", () => {
    const r = validateIsometricAttempt(ISOMETRIC_2026_08_01[0], CTX_2026_08_01);
    expect(r.flagIds).toContain("V_ILLNESS");
  });

  it("marque le Léger du 1er août invalide sur V_ILLNESS, sans V_HRMAX", () => {
    const r = validateAerobicTest(LEGER_2026_08_01, {
      rhrToday: RHR_2026_08_01,
      rhrBaseline: PROFILE.hrRestBase,
      profileHrMax: PROFILE.hrMax,
    });
    expect(r.isValid).toBe(false);
    expect(r.flagIds).toEqual(["V_ILLNESS"]);
  });
});

// ═══════════════════════════════════════════════════════════════
// §5.1 — portes isométriques, une par une
// ═══════════════════════════════════════════════════════════════

describe("§5.1 portes isométriques", () => {
  it("laisse passer un essai propre", () => {
    expect(validateIsometricAttempt(goodAttempt(), CTX_CLEAN).isValid).toBe(true);
  });

  it("V_RAMP : 5,0 s passe, 5,1 s échoue", () => {
    expect(
      validateIsometricAttempt(goodAttempt({ timeToPeakS: 5.0 }), CTX_CLEAN).flagIds,
    ).not.toContain("V_RAMP");
    expect(
      validateIsometricAttempt(goodAttempt({ timeToPeakS: 5.1 }), CTX_CLEAN).flagIds,
    ).toContain("V_RAMP");
  });

  it("V_ONSET : 15 N·s passe, 14,9 échoue", () => {
    expect(
      validateIsometricAttempt(goodAttempt({ impulse100ms: 15 }), CTX_CLEAN).flagIds,
    ).not.toContain("V_ONSET");
    expect(
      validateIsometricAttempt(goodAttempt({ impulse100ms: 14.9 }), CTX_CLEAN).flagIds,
    ).toContain("V_ONSET");
  });

  it("V_SETUP : montage différent du dernier test valide du même type", () => {
    const ctx: IsometricValidityContext = {
      ...CTX_CLEAN,
      lastValidSetupIdByType: { imtp: "setup-imtp-a" },
    };
    expect(validateIsometricAttempt(goodAttempt(), ctx).flagIds).not.toContain("V_SETUP");
    expect(
      validateIsometricAttempt(goodAttempt({ setupId: "setup-imtp-b" }), ctx).flagIds,
    ).toContain("V_SETUP");
  });

  it("V_BODYWEIGHT : au-delà de 2 % d'écart avec la balance", () => {
    // 74,3 kg à la balance ; 2 % = 1,486 kg.
    expect(
      validateIsometricAttempt(goodAttempt({ bodyweightKg: 75.7 }), CTX_CLEAN).flagIds,
    ).not.toContain("V_BODYWEIGHT");
    expect(
      validateIsometricAttempt(goodAttempt({ bodyweightKg: 77 }), CTX_CLEAN).flagIds,
    ).toContain("V_BODYWEIGHT");
  });

  it("V_ATTEMPTS : provisoire tant que 3 essais valides ne sont pas réunis", () => {
    const two = [
      goodAttempt({ id: "a", attemptNo: 1, peakForceN: 1400 }),
      goodAttempt({ id: "b", attemptNo: 2, peakForceN: 1405 }),
    ];
    const partial = validateIsometricSession(two, CTX_CLEAN);
    expect(partial.every((r) => r.validity.flagIds.includes("V_ATTEMPTS"))).toBe(true);
    expect(
      partial[0].validity.flags.find((f) => f.id === "V_ATTEMPTS")?.message,
    ).toBe("Provisoire : 2/3 essais.");
    expect(
      partial[0].validity.flags.find((f) => f.id === "V_ATTEMPTS")?.provisional,
    ).toBe(true);

    const three = [...two, goodAttempt({ id: "c", attemptNo: 3, peakForceN: 1398 })];
    const complete = validateIsometricSession(three, CTX_CLEAN);
    expect(complete.every((r) => r.validity.isValid)).toBe(true);
  });

  it("V_SPREAD : CV > 10 % entre les essais", () => {
    const spread = [
      goodAttempt({ id: "a", attemptNo: 1, peakForceN: 1000 }),
      goodAttempt({ id: "b", attemptNo: 2, peakForceN: 1200 }),
      goodAttempt({ id: "c", attemptNo: 3, peakForceN: 1400 }),
    ];
    const results = validateIsometricSession(spread, CTX_CLEAN);
    expect(results.every((r) => r.validity.flagIds.includes("V_SPREAD"))).toBe(true);
    // Un essai écarté par V_SPREAD ne compte pas comme valide.
    expect(results[0].validity.flags.find((f) => f.id === "V_ATTEMPTS")?.message).toBe(
      "Provisoire : 0/3 essais.",
    );
  });

  it("regroupe les cohortes par jour, type et côté", () => {
    const mixed = [
      goodAttempt({ id: "l1", testType: "knee_ext", side: "left" }),
      goodAttempt({ id: "r1", testType: "knee_ext", side: "right" }),
      goodAttempt({ id: "r2", testType: "knee_ext", side: "right", attemptNo: 2 }),
      goodAttempt({ id: "r3", testType: "knee_ext", side: "right", attemptNo: 3 }),
    ];
    const byId = new Map(
      validateIsometricSession(mixed, CTX_CLEAN).map((r) => [r.testId, r]),
    );
    expect(byId.get("l1")!.validity.flagIds).toContain("V_ATTEMPTS"); // 1 seul essai
    expect(byId.get("r1")!.validity.isValid).toBe(true); // 3 essais du côté droit
  });

  it("calcule le CV sur l'écart-type d'échantillon", () => {
    expect(coefficientOfVariationPct([100, 100, 100])).toBe(0);
    expect(coefficientOfVariationPct([100])).toBeNull();
    expect(coefficientOfVariationPct([90, 100, 110])).toBeCloseTo(10, 5);
  });
});

// ═══════════════════════════════════════════════════════════════
// §5.2 / §5.3
// ═══════════════════════════════════════════════════════════════

describe("§5.2 portes aérobies", () => {
  it("V_HRMAX sous 95 % de la FC max profil", () => {
    const r = validateAerobicTest(
      { ...LEGER_2026_08_01, hrMaxObserved: 180 },
      { rhrToday: 57, rhrBaseline: 58, profileHrMax: 193 },
    );
    expect(r.flagIds).toContain("V_HRMAX");
    expect(r.flags[0].message).toBe(
      "Effort probablement sous-maximal (FC max atteinte 180 vs 193).",
    );
  });

  it("183 bpm échoue, 184 passe (0,95 × 193 = 183,35)", () => {
    const ctx = { rhrToday: 57, rhrBaseline: 58, profileHrMax: 193 };
    expect(
      validateAerobicTest({ ...LEGER_2026_08_01, hrMaxObserved: 183 }, ctx).flagIds,
    ).toContain("V_HRMAX");
    expect(
      validateAerobicTest({ ...LEGER_2026_08_01, hrMaxObserved: 184 }, ctx).isValid,
    ).toBe(true);
  });
});

describe("§5.3 blocage préventif", () => {
  it("bloque le test max quand la FC repos dépasse baseline + 5", () => {
    const block = preventiveBlockForMaxTest(RHR_2026_08_01, PROFILE.hrRestBase);
    expect(block.blocked).toBe(true);
    expect(block.body).toContain("67,5 bpm contre un baseline de 58");
    expect(block.actions[0]).toBe("Reporter"); // option par défaut
  });

  it("ne bloque pas en conditions normales", () => {
    expect(preventiveBlockForMaxTest(59, 58).blocked).toBe(false);
  });
});
