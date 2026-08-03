/**
 * BASELINE — modèle de domaine (miroir TS du schéma §3).
 *
 * Ces types sont écrits à la main plutôt que générés : ils sont la source de
 * vérité des moteurs (§4, §5), qui sont des fonctions pures sans dépendance
 * Supabase. `supabase gen types` produira en parallèle les types de la couche
 * d'accès aux données ; on les fera converger à l'étape 5.
 */

export type IsoTestType = "imtp" | "knee_ext" | "hip_add" | "hip_abd";
export type Side = "bilateral" | "left" | "right";
export type AerobicProtocol = "leger20m" | "30-15ift" | "cpet" | "field";
export type Severity = "red" | "amber" | "info" | "positive";

/** Date civile ISO `YYYY-MM-DD`. Les moteurs ne raisonnent jamais en fuseau. */
export type IsoDate = string;

export interface AthleteProfile {
  fullName: string;
  dob: IsoDate;
  heightCm: number;
  hrMax: number | null;
  hrRestBase: number | null;
  vt1Hr: number | null;
  z2CeilingHr: number | null;
  vo2maxLab: number | null;
  vo2maxLabDate: IsoDate | null;
  vo2maxLabAbs: number | null;
  hrMaxIsDefault: boolean;
}

export interface IsometricTest {
  id: string;
  performedAt: string; // ISO 8601
  testType: IsoTestType;
  side: Side;
  attemptNo: number;
  setupId: string | null;
  peakForceN: number;
  rfd100ms: number | null;
  timeToPeakS: number | null;
  impulse100ms: number | null;
  relativeForcePct: number | null;
  testDurationS: number | null;
  bodyweightKg: number | null;
  notes?: string | null;
}

export interface AerobicTest {
  id: string;
  performedAt: string;
  protocol: AerobicProtocol;
  bodyweightKg: number;
  stageReached: number | null;
  vo2maxRel: number | null;
  /** Colonne générée : round(vo2maxRel × bodyweightKg). Voir §4.3. */
  vo2maxAbs: number | null;
  /**
   * Absolu mesuré au labo, quand il existe. Prime sur `vo2maxAbs` : le CPET
   * mesure 2969 mL/min là où le produit du relatif arrondi donne 2972.
   */
  vo2maxAbsMeasured: number | null;
  viftKmh: number | null;
  hrMaxObserved: number | null;
  rqMax: number | null;
}

export interface BodyScan {
  measuredAt: string;
  weightKg: number;
  fatPct: number | null;
  fatMassKg: number | null;
  muscleMassKg: number | null;
  muscleTrunkKg: number | null;
  muscleArmLKg: number | null;
  muscleArmRKg: number | null;
  muscleLegLKg: number | null;
  muscleLegRKg: number | null;
}

export interface VitalsDaily {
  measuredOn: IsoDate;
  hrvRmssd: number | null;
  rhr: number | null;
  recoveryPct: number | null;
  sleepScore: number | null;
  sleepTotalMin: number | null;
  steps: number | null;
  /** Marqué à la main ou importé de Bevel. Utilisé par HRV_REBOUND (§4.2). */
  illness: boolean;
}

export interface NutritionDaily {
  measuredOn: IsoDate;
  kcal: number | null;
  proteinG: number | null;
  carbsG: number | null;
  fatG: number | null;
}

export interface JumpTest {
  id: string;
  performedAt: string;
  protocol: "CMJ" | "SJ" | "DJ";
  attemptsCm: number[];
  bestCm: number;
}

export interface RecoveryLog {
  performedOn: IsoDate;
  saunaMin: number | null;
  saunaTempC: number | null;
  saunaAt: string | null;
  spaMin: number | null;
  spaTempC: number | null;
  spaAt: string | null;
  pbmMin: number | null;
  pbmAt: string | null;
}

export interface TrainingSession {
  id: string;
  performedAt: string;
  modality:
    | "resistance"
    | "z2"
    | "hiit"
    | "power"
    | "swim"
    | "walk"
    | "mobility"
    | "sauna";
  durationMin: number | null;
}

export interface Alert {
  ruleId: string;
  raisedOn: IsoDate;
  severity: Severity;
  title: string;
  body: string;
  metricValue: number | null;
  threshold: number | null;
  sourceRef: string | null;
}
