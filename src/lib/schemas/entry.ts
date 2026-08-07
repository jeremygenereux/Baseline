/**
 * BASELINE — schémas de saisie (§6.6)
 *
 * Zod est le validateur de forme (types, bornes physiques). Il ne dit pas si
 * une mesure est *exploitable* — ça, c'est le moteur de validité (§5), qui
 * tourne en parallèle sur les mêmes valeurs et affiche ses portes en direct.
 *
 * La distinction est délibérée : Zod refuse d'enregistrer, le moteur de
 * validité enregistre en marquant invalide.
 */

import { z } from "zod";

/** Champ numérique optionnel : `""` (champ vide) devient `null`, pas `0`. */
function optionalNumber(schema: z.ZodNumber) {
  return z.preprocess(
    (v) => (v === "" || v === null || v === undefined ? null : Number(v)),
    schema.nullable(),
  );
}

function requiredNumber(schema: z.ZodNumber) {
  return z.preprocess(
    (v) => (v === "" || v === null || v === undefined ? Number.NaN : Number(v)),
    schema,
  );
}

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date attendue au format AAAA-MM-JJ");
const isoDateTime = z.string().min(16, "Date et heure requises");

// ─────────────────────────────────────────────────────────────
// 1 — Scan corporel
// ─────────────────────────────────────────────────────────────

export const bodyScanSchema = z.object({
  measuredAt: isoDateTime,
  weightKg: requiredNumber(z.number().min(30, "Poids invalide").max(200, "Poids invalide")),
  fatPct: optionalNumber(z.number().min(1).max(70)),
  fatMassKg: optionalNumber(z.number().min(0).max(120)),
  muscleMassKg: optionalNumber(z.number().min(0).max(120)),
  boneMassKg: optionalNumber(z.number().min(0).max(20)),
  waterPct: optionalNumber(z.number().min(20).max(80)),
  muscleTrunkKg: optionalNumber(z.number().min(0).max(60)),
  muscleArmLKg: optionalNumber(z.number().min(0).max(20)),
  muscleArmRKg: optionalNumber(z.number().min(0).max(20)),
  muscleLegLKg: optionalNumber(z.number().min(0).max(40)),
  muscleLegRKg: optionalNumber(z.number().min(0).max(40)),
  fatTrunkKg: optionalNumber(z.number().min(0).max(60)),
  fatArmLKg: optionalNumber(z.number().min(0).max(20)),
  fatArmRKg: optionalNumber(z.number().min(0).max(20)),
  fatLegLKg: optionalNumber(z.number().min(0).max(40)),
  fatLegRKg: optionalNumber(z.number().min(0).max(40)),
});
export type BodyScanInput = z.input<typeof bodyScanSchema>;

// ─────────────────────────────────────────────────────────────
// 2 — Test isométrique
// ─────────────────────────────────────────────────────────────

export const isometricSchema = z.object({
  performedAt: isoDateTime,
  testType: z.enum(["imtp", "knee_ext", "hip_add", "hip_abd"]),
  side: z.enum(["bilateral", "left", "right"]),
  attemptNo: requiredNumber(z.number().int().min(1).max(10)),
  setupId: z.string().nullable(),
  peakForceN: requiredNumber(z.number().min(1, "Pic de force requis").max(9999)),
  rfd100ms: optionalNumber(z.number().min(0).max(99999)),
  timeToPeakS: optionalNumber(z.number().min(0).max(60)),
  impulse100ms: optionalNumber(z.number().min(0).max(9999)),
  relativeForcePct: optionalNumber(z.number().min(0).max(999)),
  testDurationS: optionalNumber(z.number().int().min(1).max(120)),
  bodyweightKg: optionalNumber(z.number().min(30).max(200)),
  notes: z.string().nullable(),
});
export type IsometricInput = z.input<typeof isometricSchema>;

// ─────────────────────────────────────────────────────────────
// 3 — Saut (CMJ)
// ─────────────────────────────────────────────────────────────

export const jumpSchema = z.object({
  performedAt: isoDateTime,
  protocol: z.enum(["CMJ", "SJ", "DJ"]),
  attemptsCm: z
    .array(optionalNumber(z.number().min(5).max(120)))
    .transform((arr) => arr.filter((v): v is number => v != null))
    .refine((arr) => arr.length > 0, "Au moins un essai requis"),
});
export type JumpInput = z.input<typeof jumpSchema>;

// ─────────────────────────────────────────────────────────────
// 4 — Test aérobie
// ─────────────────────────────────────────────────────────────

export const aerobicSchema = z.object({
  performedAt: isoDateTime,
  protocol: z.enum(["leger20m", "30-15ift", "cpet", "field"]),
  bodyweightKg: requiredNumber(z.number().min(30, "Poids requis").max(200)),
  stageReached: optionalNumber(z.number().min(0).max(30)),
  vo2maxRel: optionalNumber(z.number().min(10).max(99)),
  vo2maxAbsMeasured: optionalNumber(z.number().int().min(500).max(9000)),
  viftKmh: optionalNumber(z.number().min(5).max(30)),
  hrMaxObserved: optionalNumber(z.number().int().min(80).max(230)),
  rqMax: optionalNumber(z.number().min(0.5).max(2)),
  tempC: optionalNumber(z.number().min(-30).max(45)),
  surface: z.string().nullable(),
  notes: z.string().nullable(),
});
export type AerobicInput = z.input<typeof aerobicSchema>;

// ─────────────────────────────────────────────────────────────
// 5 — Séance d'entraînement
// ─────────────────────────────────────────────────────────────

export const sessionSchema = z.object({
  performedAt: isoDateTime,
  modality: z.enum([
    "resistance",
    "z2",
    "hiit",
    "power",
    "swim",
    "walk",
    "mobility",
    "sauna",
  ]),
  split: z.enum(["upper", "lower", "arms_delts", "full_body"]).nullable(),
  durationMin: optionalNumber(z.number().int().min(1).max(600)),
  rirTarget: optionalNumber(z.number().int().min(0).max(10)),
  rpe: optionalNumber(z.number().int().min(1).max(10)),
  volumeLoad: optionalNumber(z.number().min(0).max(999999)),
  location: z.enum(["home_gym", "world_gym", "aqua_complexe"]).nullable(),
  notes: z.string().nullable(),
});
export type SessionInput = z.input<typeof sessionSchema>;

// ─────────────────────────────────────────────────────────────
// 6 — Vitaux du jour
// ─────────────────────────────────────────────────────────────

export const vitalsSchema = z.object({
  measuredOn: isoDate,
  hrvRmssd: optionalNumber(z.number().min(1).max(300)),
  rhr: optionalNumber(z.number().int().min(25).max(120)),
  recoveryPct: optionalNumber(z.number().int().min(0).max(100)),
  sleepScore: optionalNumber(z.number().int().min(0).max(100)),
  sleepTotalMin: optionalNumber(z.number().int().min(0).max(1000)),
  deepSleepMin: optionalNumber(z.number().int().min(0).max(600)),
  steps: optionalNumber(z.number().int().min(0).max(100000)),
  bpSystolic: optionalNumber(z.number().int().min(70).max(220)),
  bpDiastolic: optionalNumber(z.number().int().min(40).max(140)),
  illness: z.boolean(),
});
export type VitalsInput = z.input<typeof vitalsSchema>;

// ─────────────────────────────────────────────────────────────
// 7 — Nutrition du jour
// ─────────────────────────────────────────────────────────────

export const nutritionSchema = z.object({
  measuredOn: isoDate,
  kcal: optionalNumber(z.number().int().min(0).max(12000)),
  proteinG: optionalNumber(z.number().min(0).max(600)),
  carbsG: optionalNumber(z.number().min(0).max(1500)),
  fatG: optionalNumber(z.number().min(0).max(500)),
});
export type NutritionInput = z.input<typeof nutritionSchema>;

// ─────────────────────────────────────────────────────────────

// ─────────────────────────────────────────────────────────────
// 8 — Circonférences (ZOZO Fit, ruban)
// ─────────────────────────────────────────────────────────────

/**
 * Sites mesurés. Les paires G/D sont déclarées ensemble : c'est l'asymétrie
 * qui porte l'information, pas la valeur isolée (§6.3).
 */
export const CIRCUMFERENCE_SITES = [
  { key: "cou", label: "Cou", group: "Tronc", pair: null },
  { key: "epaules", label: "Épaules", group: "Tronc", pair: null },
  { key: "poitrine", label: "Poitrine", group: "Tronc", pair: null },
  { key: "taille", label: "Taille", group: "Tronc", pair: null },
  { key: "hanches", label: "Hanches", group: "Tronc", pair: null },
  { key: "bras_g", label: "Bras G", group: "Bras", pair: "bras" },
  { key: "bras_d", label: "Bras D", group: "Bras", pair: "bras" },
  { key: "avant_bras_g", label: "Avant-bras G", group: "Bras", pair: "avant_bras" },
  { key: "avant_bras_d", label: "Avant-bras D", group: "Bras", pair: "avant_bras" },
  { key: "cuisse_g", label: "Cuisse G", group: "Jambes", pair: "cuisse" },
  { key: "cuisse_d", label: "Cuisse D", group: "Jambes", pair: "cuisse" },
  { key: "mollet_g", label: "Mollet G", group: "Jambes", pair: "mollet" },
  { key: "mollet_d", label: "Mollet D", group: "Jambes", pair: "mollet" },
] as const;

export type CircumferenceSite = (typeof CIRCUMFERENCE_SITES)[number]["key"];

export const circumferenceSchema = z
  .object({
    measuredOn: isoDate,
    source: z.enum(["zozo", "ruban"]),
    values: z.record(
      z.string(),
      optionalNumber(z.number().min(5, "Trop petit").max(200, "Trop grand")),
    ),
  })
  .refine(
    (v) => Object.values(v.values).some((n) => n != null),
    { message: "Au moins une circonférence est requise.", path: ["values"] },
  );
export type CircumferenceInput = z.input<typeof circumferenceSchema>;

// ─────────────────────────────────────────────────────────────
// 9 — Récupération (sauna, spa, lumière rouge, percussion, mobilité)
// ─────────────────────────────────────────────────────────────

/** `HH:MM` ou vide. Les heures situent la séance dans la soirée (§4.2). */
const clockTime = z
  .string()
  .trim()
  .refine((v) => v === "" || /^\d{2}:\d{2}$/.test(v), "Heure attendue HH:MM")
  .transform((v) => (v === "" ? null : v))
  .nullable();

export const recoverySchema = z
  .object({
    performedOn: isoDate,
    saunaAt: clockTime,
    saunaMin: optionalNumber(z.number().int().min(1).max(180)),
    saunaTempC: optionalNumber(z.number().min(30).max(120)),
    saunaRounds: optionalNumber(z.number().int().min(1).max(10)),
    spaAt: clockTime,
    spaMin: optionalNumber(z.number().int().min(1).max(120)),
    spaTempC: optionalNumber(z.number().min(20).max(45)),
    pbmAt: clockTime,
    pbmMin: optionalNumber(z.number().int().min(1).max(120)),
    pbmTarget: z.string().trim().nullable(),
    pbmDistanceCm: optionalNumber(z.number().int().min(5).max(200)),
    hypervoltAt: clockTime,
    hypervoltMin: optionalNumber(z.number().int().min(1).max(120)),
    mobilityMin: optionalNumber(z.number().int().min(1).max(180)),
    notes: z.string().trim().nullable(),
  })
  .refine(
    (r) =>
      r.saunaMin != null ||
      r.spaMin != null ||
      r.pbmMin != null ||
      r.hypervoltMin != null ||
      r.mobilityMin != null,
    { message: "Au moins une modalité doit avoir une durée.", path: ["spaMin"] },
  );
export type RecoveryInput = z.input<typeof recoverySchema>;

// ─────────────────────────────────────────────────────────────

/**
 * Ce qui se saisit à la main, et ce qui n'a plus à l'être.
 *
 * `mesure` — ce qu'aucun appareil ne rapporte : les tests de terrain, le ruban
 * de mesure, la soirée sauna, le rapport du laboratoire.
 *
 * `correction` — ce que l'import couvre désormais. Ces formulaires écrivent
 * dans les tables de saisie, qui **priment** sur les données importées
 * (`lib/metrics/registry.ts`). Ils servent à contredire un appareil, pas à
 * tenir un journal quotidien — d'où leur relégation dans un repli.
 */
/**
 * Tension artérielle.
 *
 * Trois mesures, parce que la première est presque toujours la plus haute —
 * c'est la réaction au brassard lui-même. Seules les deux dernières comptent,
 * et le schéma refuse d'enregistrer si elles manquent.
 */
export const bloodPressureSchema = z.object({
  measuredOn: isoDate,
  // La première mesure est facultative : elle sert de mise en route et
  // n'entre pas dans la moyenne.
  sys1: optionalNumber(z.number().int().min(60).max(260)),
  dia1: optionalNumber(z.number().int().min(30).max(160)),
  sys2: requiredNumber(z.number().int().min(60, "Systolique invalide").max(260, "Systolique invalide")),
  dia2: requiredNumber(z.number().int().min(30, "Diastolique invalide").max(160, "Diastolique invalide")),
  sys3: requiredNumber(z.number().int().min(60, "Systolique invalide").max(260, "Systolique invalide")),
  dia3: requiredNumber(z.number().int().min(30, "Diastolique invalide").max(160, "Diastolique invalide")),
  pulse: optionalNumber(z.number().int().min(30).max(200)),
  arm: z.enum(["gauche", "droit"]),
  notes: z.string().trim().nullable().optional(),
});

export type BloodPressureInput = z.infer<typeof bloodPressureSchema>;

/** La moyenne des deux dernières mesures — jamais celle des trois. */
export function meanBloodPressure(i: BloodPressureInput): {
  systolic: number;
  diastolic: number;
} {
  return {
    systolic: Math.round((i.sys2 + i.sys3) / 2),
    diastolic: Math.round((i.dia2 + i.dia3) / 2),
  };
}

/**
 * Bien-être mental — le WHO-5 de l'OMS, tel quel.
 *
 * Cinq questions sur les deux dernières semaines, échelle 0-5, score × 4 sur
 * 100. On n'invente pas d'échelle maison : celle-ci a des seuils publiés
 * (< 52 : bien-être faible) et vingt-cinq ans de validation. Les cinq
 * réponses sont stockées, pas seulement le score — c'est la question qui
 * baisse qui informe, pas la moyenne qui la dilue.
 */
export const WHO5_QUESTIONS = [
  "Je me suis senti bien et de bonne humeur",
  "Je me suis senti calme et tranquille",
  "Je me suis senti plein d'énergie et vigoureux",
  "Je me suis réveillé en me sentant frais et dispos",
  "Ma vie quotidienne a été remplie de choses qui m'intéressent",
] as const;

export const WHO5_CHOICES = [
  { value: 5, label: "Tout le temps" },
  { value: 4, label: "La plupart du temps" },
  { value: 3, label: "Plus de la moitié du temps" },
  { value: 2, label: "Moins de la moitié du temps" },
  { value: 1, label: "De temps en temps" },
  { value: 0, label: "À aucun moment" },
] as const;

const who5Answer = z.number().int().min(0).max(5);

export const wellbeingSchema = z.object({
  measuredOn: isoDate,
  q1: who5Answer,
  q2: who5Answer,
  q3: who5Answer,
  q4: who5Answer,
  q5: who5Answer,
  notes: z.string().trim().nullable().optional(),
});

export type WellbeingInput = z.infer<typeof wellbeingSchema>;

/** Score officiel : somme des cinq réponses × 4, de 0 à 100. */
export function who5Score(i: Pick<WellbeingInput, "q1" | "q2" | "q3" | "q4" | "q5">): number {
  return (i.q1 + i.q2 + i.q3 + i.q4 + i.q5) * 4;
}

export const ENTRY_FORMS = [
  { key: "blood-pressure", label: "Tension artérielle", hint: "Tensiomètre · protocole guidé", group: "mesure" },
  { key: "wellbeing", label: "Bien-être mental", hint: "WHO-5 · cinq questions", group: "mesure" },
  { key: "isometric", label: "Test isométrique", hint: "Voltra · pic, RFD, TTP", group: "mesure" },
  { key: "jump", label: "Saut CMJ", hint: "MyJumpLab · 3 essais", group: "mesure" },
  { key: "aerobic", label: "Test aérobie", hint: "Léger, 30-15, CPET", group: "mesure" },
  { key: "circumference", label: "Circonférences", hint: "ZOZO Fit · 13 sites", group: "mesure" },
  { key: "recovery", label: "Récupération", hint: "Sauna, spa, lumière rouge", group: "mesure" },
  { key: "blood", label: "Bilan sanguin", hint: "Marqueurs et plages du rapport", group: "mesure" },
  { key: "cpet", label: "Épreuve d'effort", hint: "CPET · seuils, ventilation, FC", group: "mesure" },

  { key: "body-scan", label: "Scan corporel", hint: "Corrige une pesée importée", group: "correction" },
  { key: "vitals", label: "Vitaux du jour", hint: "Corrige VFC, FC repos, pas", group: "correction" },
  { key: "nutrition", label: "Nutrition du jour", hint: "Corrige kcal et macros", group: "correction" },
  { key: "session", label: "Séance", hint: "Une séance que la montre a manquée", group: "correction" },
] as const;

export type EntryGroup = (typeof ENTRY_FORMS)[number]["group"];

export type EntryFormKey = (typeof ENTRY_FORMS)[number]["key"];

export function isEntryFormKey(value: string | undefined): value is EntryFormKey {
  return ENTRY_FORMS.some((f) => f.key === value);
}
