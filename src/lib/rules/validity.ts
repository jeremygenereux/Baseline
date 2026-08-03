/**
 * BASELINE — MOTEUR DE VALIDITÉ (§5)
 *
 * La fonctionnalité signature. Avant qu'une mesure soit acceptée, elle passe
 * des portes. Une mesure qui échoue est **enregistrée mais marquée invalide**,
 * exclue de toutes les moyennes et de tous les scores, et affichée barrée avec
 * le motif.
 *
 * Fonctions pures, aucune dépendance UI ni Supabase.
 */

import type { AerobicTest, IsoTestType, IsometricTest, Side } from "@/lib/types";

// ─────────────────────────────────────────────────────────────
// Seuils — exportés pour que la saisie (§6.6) valide en direct
// avec exactement les mêmes nombres que le moteur.
// ─────────────────────────────────────────────────────────────

export const THRESHOLDS = {
  /** Le pic doit arriver en 2-4 s ; au-delà de 5,0 s la montée est progressive. */
  RAMP_MAX_TIME_TO_PEAK_S: 5.0,
  /** Sous 15 N·s, les 100 premières ms ne contiennent que la pré-tension. */
  ONSET_MIN_IMPULSE_100MS: 15,
  /** Nombre d'essais valides requis par type/côté et par jour. */
  MIN_VALID_ATTEMPTS: 3,
  /** Au-delà, l'écart entre essais traduit un positionnement instable. */
  SPREAD_MAX_CV_PCT: 10,
  /** FC repos au-dessus de baseline + 5 → conditions compromises. */
  ILLNESS_RHR_DELTA: 5,
  /** Écart toléré entre le poids saisi dans l'appareil et la balance. */
  BODYWEIGHT_MAX_DELTA_PCT: 2,
  /** Sous 95 % de la FC max profil, l'effort est probablement sous-maximal. */
  HRMAX_MIN_FRACTION: 0.95,
} as const;

export type ValidityFlagId =
  | "V_RAMP"
  | "V_ONSET"
  | "V_ATTEMPTS"
  | "V_SPREAD"
  | "V_SETUP"
  | "V_ILLNESS"
  | "V_BODYWEIGHT"
  | "V_HRMAX";

export interface ValidityFlag {
  id: ValidityFlagId;
  message: string;
  /** Valeur mesurée ayant déclenché la porte, pour l'affichage barré. */
  value: number | null;
  /**
   * Un drapeau provisoire peut disparaître sans que la mesure change :
   * V_ATTEMPTS se lève dès qu'un 3e essai valide est enregistré.
   */
  provisional: boolean;
}

export interface ValidityResult {
  isValid: boolean;
  flags: ValidityFlag[];
  /** Prêt à écrire dans `isometric_test.validity_flags` / `aerobic_test.validity_flags`. */
  flagIds: ValidityFlagId[];
}

export interface IsometricValidityContext {
  /** FC repos du jour du test. */
  rhrToday: number | null;
  /** Baseline glissant 28 j du profil. */
  rhrBaseline: number | null;
  /** setup_id du dernier test **valide** du même type, ou null si aucun. */
  lastValidSetupIdByType: Partial<Record<IsoTestType, string | null>>;
  /** Poids du dernier `body_scan`, en kg. */
  lastBodyScanWeightKg: number | null;
}

export interface AerobicValidityContext {
  rhrToday: number | null;
  rhrBaseline: number | null;
  /** `hr_max` du profil — 193, mesuré au CPET. */
  profileHrMax: number | null;
}

// ─────────────────────────────────────────────────────────────
// Utilitaires
// ─────────────────────────────────────────────────────────────

/** Formate un nombre à la française : 10,12 — comme les messages de la §5.1. */
export function fr(n: number, digits = 1): string {
  return n.toFixed(digits).replace(".", ",");
}

/**
 * Jour civil d'un timestamp ISO. On tranche la chaîne plutôt que de passer par
 * `Date` : le moteur doit être déterministe quel que soit le fuseau du process.
 */
export function civilDay(isoTimestamp: string): string {
  return isoTimestamp.slice(0, 10);
}

/** Coefficient de variation en %, écart-type d'échantillon (n-1). */
export function coefficientOfVariationPct(values: number[]): number | null {
  if (values.length < 2) return null;
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  if (mean === 0) return null;
  const variance =
    values.reduce((acc, v) => acc + (v - mean) ** 2, 0) / (values.length - 1);
  return (Math.sqrt(variance) / Math.abs(mean)) * 100;
}

/** Vrai si la FC de repos du jour dépasse le baseline + 5 (§5.1 `V_ILLNESS`). */
export function isIllnessConditionActive(
  rhrToday: number | null,
  rhrBaseline: number | null,
): boolean {
  if (rhrToday == null || rhrBaseline == null) return false;
  return rhrToday > rhrBaseline + THRESHOLDS.ILLNESS_RHR_DELTA;
}

function result(flags: ValidityFlag[]): ValidityResult {
  return {
    isValid: flags.length === 0,
    flags,
    flagIds: flags.map((f) => f.id),
  };
}

// ─────────────────────────────────────────────────────────────
// §5.1 — Portes isométriques
// ─────────────────────────────────────────────────────────────

/**
 * Portes évaluables sur un essai isolé : `V_RAMP`, `V_ONSET`, `V_SETUP`,
 * `V_ILLNESS`, `V_BODYWEIGHT`.
 *
 * C'est cette fonction que le formulaire appelle à la frappe (§6.6) — le champ
 * `time_to_peak_s` vire au rouge dès qu'il dépasse 5,0.
 *
 * `V_ATTEMPTS` et `V_SPREAD` dépendent de la série du jour : voir
 * {@link validateIsometricSession}.
 */
export function validateIsometricAttempt(
  test: IsometricTest,
  ctx: IsometricValidityContext,
): ValidityResult {
  const flags: ValidityFlag[] = [];

  // V_RAMP — montée trop lente.
  if (
    test.timeToPeakS != null &&
    test.timeToPeakS > THRESHOLDS.RAMP_MAX_TIME_TO_PEAK_S
  ) {
    flags.push({
      id: "V_RAMP",
      value: test.timeToPeakS,
      provisional: false,
      message:
        `Montée trop lente (${fr(test.timeToPeakS, 2)} s). Le pic doit arriver ` +
        `en 2-4 s. Tu as monté progressivement au lieu d'exploser.`,
    });
  }

  // V_ONSET — aucun onset explosif.
  if (
    test.impulse100ms != null &&
    test.impulse100ms < THRESHOLDS.ONSET_MIN_IMPULSE_100MS
  ) {
    flags.push({
      id: "V_ONSET",
      value: test.impulse100ms,
      provisional: false,
      message:
        `Aucun onset explosif détecté. Les 100 premières ms ne contiennent ` +
        `que la pré-tension — RFD inexploitable.`,
    });
  }

  // V_SETUP — montage différent du dernier test valide du même type.
  const lastSetupId = ctx.lastValidSetupIdByType[test.testType];
  if (lastSetupId != null && test.setupId !== lastSetupId) {
    flags.push({
      id: "V_SETUP",
      value: null,
      provisional: false,
      message: "Montage différent du dernier test. Comparaison invalide.",
    });
  }

  // V_ILLNESS — test max en conditions compromises.
  if (isIllnessConditionActive(ctx.rhrToday, ctx.rhrBaseline)) {
    flags.push({
      id: "V_ILLNESS",
      value: ctx.rhrToday,
      provisional: false,
      message: `Test max effectué en conditions compromises (FC repos ${fr(ctx.rhrToday!, 1)}).`,
    });
  }

  // V_BODYWEIGHT — poids appareil incohérent avec la balance.
  if (test.bodyweightKg != null && ctx.lastBodyScanWeightKg != null) {
    const deltaPct =
      (Math.abs(test.bodyweightKg - ctx.lastBodyScanWeightKg) /
        ctx.lastBodyScanWeightKg) *
      100;
    if (deltaPct > THRESHOLDS.BODYWEIGHT_MAX_DELTA_PCT) {
      flags.push({
        id: "V_BODYWEIGHT",
        value: deltaPct,
        provisional: false,
        message:
          `Poids saisi dans l'appareil (${fr(test.bodyweightKg, 1)} kg) incohérent ` +
          `avec la balance (${fr(ctx.lastBodyScanWeightKg, 1)} kg). Force relative fausse.`,
      });
    }
  }

  return result(flags);
}

export interface IsometricSessionResult {
  testId: string;
  testType: IsoTestType;
  side: Side;
  day: string;
  validity: ValidityResult;
}

/**
 * Évalue une série d'essais isométriques en appliquant, en plus des portes
 * unitaires, les deux portes de cohorte :
 *
 * - `V_ATTEMPTS` — moins de 3 essais valides pour ce type/côté ce jour-là ;
 * - `V_SPREAD`   — CV des essais > 10 %.
 *
 * Les cohortes sont formées par (jour civil, type, côté). `V_SPREAD` se calcule
 * sur les essais ayant franchi les portes unitaires : mesurer la dispersion sur
 * des essais déjà invalides n'apprendrait rien.
 */
export function validateIsometricSession(
  tests: IsometricTest[],
  ctx: IsometricValidityContext,
): IsometricSessionResult[] {
  const groups = new Map<string, IsometricTest[]>();
  for (const t of tests) {
    const key = `${civilDay(t.performedAt)}|${t.testType}|${t.side}`;
    const bucket = groups.get(key);
    if (bucket) bucket.push(t);
    else groups.set(key, [t]);
  }

  const out: IsometricSessionResult[] = [];

  for (const [key, group] of groups) {
    const base = new Map<string, ValidityResult>();
    for (const t of group) base.set(t.id, validateIsometricAttempt(t, ctx));

    const passing = group.filter((t) => base.get(t.id)!.isValid);

    // V_SPREAD — dispersion entre essais retenus.
    const cv = coefficientOfVariationPct(passing.map((t) => t.peakForceN));
    const spreadFailed = cv != null && cv > THRESHOLDS.SPREAD_MAX_CV_PCT;

    // V_ATTEMPTS — un essai écarté par V_SPREAD ne compte pas comme valide.
    const validCount = spreadFailed ? 0 : passing.length;
    const attemptsFailed = validCount < THRESHOLDS.MIN_VALID_ATTEMPTS;

    for (const t of group) {
      const flags = [...base.get(t.id)!.flags];

      if (spreadFailed) {
        flags.push({
          id: "V_SPREAD",
          value: cv,
          provisional: false,
          message:
            `Écart de ${fr(cv!, 1)} % entre les essais. Positionnement instable, ` +
            `pas une variation de force.`,
        });
      }

      if (attemptsFailed) {
        flags.push({
          id: "V_ATTEMPTS",
          value: validCount,
          provisional: true,
          message: `Provisoire : ${validCount}/${THRESHOLDS.MIN_VALID_ATTEMPTS} essais.`,
        });
      }

      out.push({
        testId: t.id,
        testType: t.testType,
        side: t.side,
        day: key.slice(0, 10),
        validity: result(flags),
      });
    }
  }

  return out;
}

// ─────────────────────────────────────────────────────────────
// §5.2 — Portes aérobies
// ─────────────────────────────────────────────────────────────

export function validateAerobicTest(
  test: AerobicTest,
  ctx: AerobicValidityContext,
): ValidityResult {
  const flags: ValidityFlag[] = [];

  if (isIllnessConditionActive(ctx.rhrToday, ctx.rhrBaseline)) {
    flags.push({
      id: "V_ILLNESS",
      value: ctx.rhrToday,
      provisional: false,
      message: "Test max en récupération d'infection.",
    });
  }

  if (test.hrMaxObserved != null && ctx.profileHrMax != null) {
    if (test.hrMaxObserved < THRESHOLDS.HRMAX_MIN_FRACTION * ctx.profileHrMax) {
      flags.push({
        id: "V_HRMAX",
        value: test.hrMaxObserved,
        provisional: false,
        message:
          `Effort probablement sous-maximal (FC max atteinte ${test.hrMaxObserved} ` +
          `vs ${ctx.profileHrMax}).`,
      });
    }
  }

  return result(flags);
}

// ─────────────────────────────────────────────────────────────
// §5.3 — Blocage préventif
// ─────────────────────────────────────────────────────────────

export interface PreventiveBlock {
  blocked: boolean;
  title: string;
  body: string;
  /** Reporter est l'option par défaut. */
  actions: readonly ["Reporter", "Enregistrer quand même — marqué invalide"];
}

/**
 * Écran de saisie d'un test maximal : si `RHR_ELEVATED` est actif, on affiche
 * l'avertissement **avant** le formulaire.
 *
 * C'est le comportement qui aurait évité les deux tests perdus du 1er août.
 */
export function preventiveBlockForMaxTest(
  rhrToday: number | null,
  rhrBaseline: number | null,
): PreventiveBlock {
  const blocked = isIllnessConditionActive(rhrToday, rhrBaseline);
  return {
    blocked,
    title: "Conditions défavorables.",
    body: blocked
      ? `Ta FC de repos est à ${fr(rhrToday!, 1)} bpm contre un baseline de ${rhrBaseline}. ` +
        `Un test maximal aujourd'hui produira des données inexploitables. ` +
        `Reporter est l'option par défaut.`
      : "",
    actions: ["Reporter", "Enregistrer quand même — marqué invalide"],
  };
}
