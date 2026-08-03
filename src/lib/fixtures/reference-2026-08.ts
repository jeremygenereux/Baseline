/**
 * BASELINE — jeu de test de référence (§9).
 *
 * Les trois tests isométriques du 1er août 2026 et le test Léger du même jour
 * sont le jeu de référence du moteur de validité : ils doivent sortir invalides
 * avec `V_RAMP` et `V_ONSET`, être exclus de toutes les moyennes, et s'afficher
 * barrés avec leur motif.
 *
 * Ce fichier sert aux tests Vitest et, à l'étape 5, au script de seed.
 */

import type { AerobicTest, AthleteProfile, BodyScan, IsometricTest } from "@/lib/types";

export const PROFILE: AthleteProfile = {
  fullName: "Jérémy Généreux",
  dob: "2002-08-29",
  heightCm: 172.5,
  hrMax: 193,
  hrRestBase: 58,
  vt1Hr: 157,
  z2CeilingHr: 135,
  vo2maxLab: 47.7,
  vo2maxLabDate: "2024-12-03",
  vo2maxLabAbs: 2969,
  hrMaxIsDefault: false,
};

export const SCAN_2026_08_02: BodyScan = {
  measuredAt: "2026-08-02T07:10:00-04:00",
  weightKg: 74.3,
  fatPct: 18.2,
  fatMassKg: 13.5,
  muscleMassKg: 57.8,
  muscleTrunkKg: 28.56,
  muscleArmLKg: 3.76,
  muscleArmRKg: 3.84,
  muscleLegLKg: 10.95,
  muscleLegRKg: 10.73,
};

/** FC de repos observée le 1er août : 67,5 bpm contre un baseline de 58. */
export const RHR_2026_08_01 = 67.5;

/**
 * Les trois tests du 1er août 2026 — tous à marquer INVALIDES.
 * TTP de 10 à 13 s (le pic devrait arriver en 2-4 s) et impulsion 100 ms
 * sous 5 N·s (seuil : 15).
 */
export const ISOMETRIC_2026_08_01: IsometricTest[] = [
  {
    id: "iso-2026-08-01-imtp",
    performedAt: "2026-08-01T16:04:00-04:00",
    testType: "imtp",
    side: "bilateral",
    attemptNo: 1,
    setupId: null,
    peakForceN: 1008,
    rfd100ms: 658.34,
    timeToPeakS: 10.12,
    impulse100ms: 5.01,
    relativeForcePct: 141,
    testDurationS: 15,
    bodyweightKg: 74.3,
  },
  {
    id: "iso-2026-08-01-knee-l",
    performedAt: "2026-08-01T16:18:00-04:00",
    testType: "knee_ext",
    side: "left",
    attemptNo: 1,
    setupId: null,
    peakForceN: 255,
    rfd100ms: 493.75,
    timeToPeakS: 11.45,
    impulse100ms: 4.82,
    relativeForcePct: 35,
    testDurationS: 15,
    bodyweightKg: 74.3,
  },
  {
    id: "iso-2026-08-01-knee-r",
    performedAt: "2026-08-01T16:26:00-04:00",
    testType: "knee_ext",
    side: "right",
    attemptNo: 1,
    setupId: null,
    peakForceN: 333,
    rfd100ms: 676.13,
    timeToPeakS: 12.96,
    impulse100ms: 4.96,
    relativeForcePct: 46,
    testDurationS: 15,
    bodyweightKg: 74.3,
  },
];

/** CPET UdeS — la référence absolue du §4.3. */
export const CPET_2024_12_03: AerobicTest = {
  id: "aero-2024-12-03-cpet",
  performedAt: "2024-12-03T09:00:00-05:00",
  protocol: "cpet",
  bodyweightKg: 62.3,
  stageReached: null,
  vo2maxRel: 47.7,
  vo2maxAbs: Math.round(47.7 * 62.3), // colonne générée : 2972
  vo2maxAbsMeasured: 2969, // valeur labo — c'est elle qui fait foi (§4.3)
  viftKmh: null,
  hrMaxObserved: 193,
  rqMax: 1.18,
};

/** Léger 20 m du 1er août — invalide : V_ILLNESS (jour 3 d'une grippe). */
export const LEGER_2026_08_01: AerobicTest = {
  id: "aero-2026-08-01-leger",
  performedAt: "2026-08-01T14:30:00-04:00",
  protocol: "leger20m",
  bodyweightKg: 74.3,
  stageReached: 7.5,
  vo2maxRel: 38.5,
  vo2maxAbs: Math.round(38.5 * 74.3), // colonne générée : 2861 mL/min
  vo2maxAbsMeasured: null, // test de terrain : pas de mesure directe
  viftKmh: null,
  hrMaxObserved: 186,
  rqMax: null,
};
