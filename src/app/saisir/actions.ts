"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { serverDb } from "@/lib/supabase/server";
import {
  loadIsometricContext,
  loadAerobicContext,
  loadSameDayIsometrics,
} from "@/lib/data/validity-context";
import {
  civilDay,
  validateAerobicTest,
  validateIsometricSession,
  type ValidityFlag,
} from "@/lib/rules/validity";
import {
  aerobicSchema,
  bodyScanSchema,
  circumferenceSchema,
  isometricSchema,
  jumpSchema,
  nutritionSchema,
  recoverySchema,
  sessionSchema,
  vitalsSchema,
  bloodPressureSchema,
  meanBloodPressure,
  wellbeingSchema,
  who5Score,
} from "@/lib/schemas/entry";
import type { IsometricTest } from "@/lib/types";
import type { Database } from "@/lib/database.types";

export interface SaveResult {
  ok: boolean;
  message: string;
  /**
   * Une mesure refusée par le moteur de validité est quand même enregistrée
   * (§5) : ces drapeaux servent à le dire à l'écran, pas à annuler l'écriture.
   */
  flags?: ValidityFlag[];
  fieldErrors?: Record<string, string[]>;
}

function invalidInput(error: z.ZodError): SaveResult {
  const fieldErrors: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "_";
    (fieldErrors[key] ??= []).push(issue.message);
  }
  return { ok: false, message: "Saisie incomplète ou hors bornes.", fieldErrors };
}

function failed(label: string, error: { message: string }): SaveResult {
  return { ok: false, message: `${label} — ${error.message}` };
}

// ─────────────────────────────────────────────────────────────
// Test isométrique — le seul formulaire dont l'écriture passe par
// une réévaluation de toute la série du jour (§5.1).
// ─────────────────────────────────────────────────────────────

export async function saveIsometric(raw: unknown): Promise<SaveResult> {
  const parsed = isometricSchema.safeParse(raw);
  if (!parsed.success) return invalidInput(parsed.error);
  const input = parsed.data;

  const db = serverDb();
  const day = civilDay(input.performedAt);

  const { data: inserted, error } = await db
    .from("isometric_test")
    .insert({
      performed_at: input.performedAt,
      test_type: input.testType,
      side: input.side,
      attempt_no: input.attemptNo,
      setup_id: input.setupId,
      peak_force_n: input.peakForceN,
      rfd_100ms: input.rfd100ms,
      time_to_peak_s: input.timeToPeakS,
      impulse_100ms: input.impulse100ms,
      relative_force_pct: input.relativeForcePct,
      test_duration_s: input.testDurationS,
      bodyweight_kg: input.bodyweightKg,
      notes: input.notes,
    })
    .select("id")
    .single();

  if (error) return failed("Enregistrement refusé", error);

  // V_ATTEMPTS et V_SPREAD dépendent de la cohorte : ajouter un essai peut
  // rendre valides des essais déjà en base. On réévalue la journée entière.
  const rows = await loadSameDayIsometrics(day);
  const ctx = await loadIsometricContext(day);

  const tests: IsometricTest[] = rows.map((r) => ({
    id: r.id,
    performedAt: r.performed_at,
    testType: r.test_type as IsometricTest["testType"],
    side: r.side as IsometricTest["side"],
    attemptNo: r.attempt_no,
    setupId: r.setup_id,
    peakForceN: Number(r.peak_force_n),
    rfd100ms: r.rfd_100ms == null ? null : Number(r.rfd_100ms),
    timeToPeakS: r.time_to_peak_s == null ? null : Number(r.time_to_peak_s),
    impulse100ms: r.impulse_100ms == null ? null : Number(r.impulse_100ms),
    relativeForcePct: r.relative_force_pct == null ? null : Number(r.relative_force_pct),
    testDurationS: r.test_duration_s,
    bodyweightKg: r.bodyweight_kg == null ? null : Number(r.bodyweight_kg),
  }));

  const results = validateIsometricSession(tests, ctx);

  await Promise.all(
    results.map((r) =>
      db
        .from("isometric_test")
        .update({ is_valid: r.validity.isValid, validity_flags: r.validity.flagIds })
        .eq("id", r.testId),
    ),
  );

  const mine = results.find((r) => r.testId === inserted.id)!;
  revalidatePath("/force");
  revalidatePath("/");

  return {
    ok: true,
    flags: mine.validity.flags,
    message: mine.validity.isValid
      ? "Essai enregistré et valide."
      : "Essai enregistré, marqué invalide — exclu de toutes les moyennes.",
  };
}

// ─────────────────────────────────────────────────────────────
// Test aérobie
// ─────────────────────────────────────────────────────────────

export async function saveAerobic(raw: unknown): Promise<SaveResult> {
  const parsed = aerobicSchema.safeParse(raw);
  if (!parsed.success) return invalidInput(parsed.error);
  const input = parsed.data;

  const ctx = await loadAerobicContext(civilDay(input.performedAt));
  const validity = validateAerobicTest(
    {
      id: "pending",
      performedAt: input.performedAt,
      protocol: input.protocol,
      bodyweightKg: input.bodyweightKg,
      stageReached: input.stageReached,
      vo2maxRel: input.vo2maxRel,
      vo2maxAbs: null,
      vo2maxAbsMeasured: input.vo2maxAbsMeasured,
      viftKmh: input.viftKmh,
      hrMaxObserved: input.hrMaxObserved,
      rqMax: input.rqMax,
    },
    ctx,
  );

  const { error } = await serverDb()
    .from("aerobic_test")
    .insert({
      performed_at: input.performedAt,
      protocol: input.protocol,
      bodyweight_kg: input.bodyweightKg,
      stage_reached: input.stageReached,
      vo2max_rel: input.vo2maxRel,
      vo2max_abs_measured: input.vo2maxAbsMeasured,
      vift_kmh: input.viftKmh,
      hr_max_observed: input.hrMaxObserved,
      rq_max: input.rqMax,
      temp_c: input.tempC,
      surface: input.surface,
      is_valid: validity.isValid,
      validity_flags: validity.flagIds,
      notes: input.notes,
    });

  if (error) return failed("Enregistrement refusé", error);

  revalidatePath("/aerobie");
  revalidatePath("/");
  return {
    ok: true,
    flags: validity.flags,
    message: validity.isValid
      ? "Test enregistré et valide."
      : "Test enregistré, marqué invalide — exclu de toutes les moyennes.",
  };
}

// ─────────────────────────────────────────────────────────────
// Formulaires sans portes de validité
// ─────────────────────────────────────────────────────────────

export async function saveBodyScan(raw: unknown): Promise<SaveResult> {
  const parsed = bodyScanSchema.safeParse(raw);
  if (!parsed.success) return invalidInput(parsed.error);
  const i = parsed.data;

  const { error } = await serverDb()
    .from("body_scan")
    .upsert(
      {
        measured_at: i.measuredAt,
        weight_kg: i.weightKg,
        fat_pct: i.fatPct,
        fat_mass_kg: i.fatMassKg,
        muscle_mass_kg: i.muscleMassKg,
        bone_mass_kg: i.boneMassKg,
        water_pct: i.waterPct,
        muscle_trunk_kg: i.muscleTrunkKg,
        muscle_arm_l_kg: i.muscleArmLKg,
        muscle_arm_r_kg: i.muscleArmRKg,
        muscle_leg_l_kg: i.muscleLegLKg,
        muscle_leg_r_kg: i.muscleLegRKg,
        fat_trunk_kg: i.fatTrunkKg,
        fat_arm_l_kg: i.fatArmLKg,
        fat_arm_r_kg: i.fatArmRKg,
        fat_leg_l_kg: i.fatLegLKg,
        fat_leg_r_kg: i.fatLegRKg,
      },
      { onConflict: "measured_at" },
    );

  if (error) return failed("Enregistrement refusé", error);
  revalidatePath("/corps");
  revalidatePath("/");
  return { ok: true, message: "Scan enregistré. Les vues affichent la moyenne 7 jours." };
}

export async function saveJump(raw: unknown): Promise<SaveResult> {
  const parsed = jumpSchema.safeParse(raw);
  if (!parsed.success) return invalidInput(parsed.error);
  const i = parsed.data;

  const { error } = await serverDb().from("jump_test").insert({
    performed_at: i.performedAt,
    protocol: i.protocol,
    attempts_cm: i.attemptsCm,
  });

  if (error) return failed("Enregistrement refusé", error);
  revalidatePath("/");
  const best = Math.max(...i.attemptsCm);
  return { ok: true, message: `Saut enregistré. Meilleur essai : ${best} cm.` };
}

export async function saveSession(raw: unknown): Promise<SaveResult> {
  const parsed = sessionSchema.safeParse(raw);
  if (!parsed.success) return invalidInput(parsed.error);
  const i = parsed.data;

  const { error } = await serverDb().from("training_session").insert({
    performed_at: i.performedAt,
    modality: i.modality,
    split: i.split,
    duration_min: i.durationMin,
    rir_target: i.rirTarget,
    rpe: i.rpe,
    volume_load: i.volumeLoad,
    location: i.location,
    notes: i.notes,
  });

  if (error) return failed("Enregistrement refusé", error);
  revalidatePath("/");
  return { ok: true, message: "Séance enregistrée." };
}

export async function saveVitals(raw: unknown): Promise<SaveResult> {
  const parsed = vitalsSchema.safeParse(raw);
  if (!parsed.success) return invalidInput(parsed.error);
  const i = parsed.data;

  // N'écrire QUE les champs renseignés.
  //
  // Un `upsert` complet mettait à `null` tout ce que le formulaire laissait
  // vide : ouvrir /saisir pour cocher « maladie » effaçait la FC de repos du
  // jour. La règle « une saisie n'est jamais écrasée » valait dans un sens et
  // était violée dans l'autre.
  type VitalsInsert = Database["public"]["Tables"]["vitals_daily"]["Insert"];
  const fields: VitalsInsert = {
    measured_on: i.measuredOn,
    illness: i.illness,
  };
  const optional: Partial<Record<keyof VitalsInsert, number | null>> = {
    hrv_rmssd: i.hrvRmssd,
    rhr: i.rhr,
    recovery_pct: i.recoveryPct,
    sleep_score: i.sleepScore,
    sleep_total_min: i.sleepTotalMin,
    deep_sleep_min: i.deepSleepMin,
    steps: i.steps,
    bp_systolic: i.bpSystolic,
    bp_diastolic: i.bpDiastolic,
  };
  for (const [column, value] of Object.entries(optional)) {
    if (value != null) {
      (fields as Record<string, unknown>)[column] = value;
    }
  }

  const { error } = await serverDb()
    .from("vitals_daily")
    .upsert(fields, { onConflict: "measured_on" });

  if (error) return failed("Enregistrement refusé", error);
  revalidatePath("/");
  revalidatePath("/saisir");
  return { ok: true, message: "Vitaux enregistrés." };
}

export async function saveCircumference(raw: unknown): Promise<SaveResult> {
  const parsed = circumferenceSchema.safeParse(raw);
  if (!parsed.success) return invalidInput(parsed.error);
  const i = parsed.data;

  const rows = Object.entries(i.values)
    .filter(([, value]) => value != null)
    .map(([site, value]) => ({
      measured_on: i.measuredOn,
      site,
      value_cm: value as number,
    }));

  const { error } = await serverDb()
    .from("circumference")
    .upsert(rows, { onConflict: "measured_on,site" });

  if (error) return failed("Enregistrement refusé", error);

  revalidatePath("/corps");
  return {
    ok: true,
    message: `${rows.length} circonférence${rows.length > 1 ? "s" : ""} enregistrée${
      rows.length > 1 ? "s" : ""
    }.`,
  };
}

export async function saveNutrition(raw: unknown): Promise<SaveResult> {
  const parsed = nutritionSchema.safeParse(raw);
  if (!parsed.success) return invalidInput(parsed.error);
  const i = parsed.data;

  const { error } = await serverDb()
    .from("nutrition_daily")
    .upsert(
      {
        measured_on: i.measuredOn,
        kcal: i.kcal,
        protein_g: i.proteinG,
        carbs_g: i.carbsG,
        fat_g: i.fatG,
      },
      { onConflict: "measured_on" },
    );

  if (error) return failed("Enregistrement refusé", error);
  revalidatePath("/");
  return { ok: true, message: "Nutrition enregistrée." };
}

// ─────────────────────────────────────────────────────────────
// Récupération — sauna, spa, lumière rouge, percussion, mobilité
//
// Les heures sont saisies en HH:MM et recomposées en instants sur la date de
// la séance : les règles du §4.2 mesurent des écarts, pas des heures murales.
// ─────────────────────────────────────────────────────────────

function instantOn(day: string, clock: string | null): string | null {
  if (!clock) return null;
  const local = new Date(`${day}T${clock}:00`);
  return Number.isNaN(local.getTime()) ? null : local.toISOString();
}

export async function saveRecovery(raw: unknown): Promise<SaveResult> {
  const parsed = recoverySchema.safeParse(raw);
  if (!parsed.success) return invalidInput(parsed.error);
  const i = parsed.data;

  const { error } = await serverDb()
    .from("recovery_log")
    .upsert(
      {
        performed_on: i.performedOn,
        sauna_min: i.saunaMin,
        sauna_temp_c: i.saunaTempC,
        sauna_rounds: i.saunaRounds,
        sauna_at: instantOn(i.performedOn, i.saunaAt),
        spa_min: i.spaMin,
        spa_temp_c: i.spaTempC,
        spa_at: instantOn(i.performedOn, i.spaAt),
        pbm_min: i.pbmMin,
        pbm_target: i.pbmTarget,
        pbm_distance_cm: i.pbmDistanceCm,
        pbm_at: instantOn(i.performedOn, i.pbmAt),
        hypervolt: i.hypervoltMin != null,
        hypervolt_min: i.hypervoltMin,
        hypervolt_at: instantOn(i.performedOn, i.hypervoltAt),
        mobility_min: i.mobilityMin,
        notes: i.notes,
      },
      { onConflict: "performed_on" },
    );

  if (error) return failed("Enregistrement refusé", error);

  revalidatePath("/recuperation");
  revalidatePath("/");
  return { ok: true, message: "Séance de récupération enregistrée." };
}

/**
 * Tension artérielle.
 *
 * On enregistre la **moyenne des deux dernières mesures**, pas les trois : la
 * première est une réaction au brassard, pas une tension de repos. Les trois
 * relevés partent en note, pour qu'on puisse toujours revenir au détail.
 */
export async function saveWellbeing(raw: unknown): Promise<SaveResult> {
  const parsed = wellbeingSchema.safeParse(raw);
  if (!parsed.success) return invalidInput(parsed.error);
  const i = parsed.data;
  const score = who5Score(i);

  // Les cinq réponses sont stockées avec le score : c'est la question qui
  // baisse qui informe, pas la moyenne qui la dilue.
  const { error } = await serverDb().from("wellbeing_entry").upsert(
    {
      measured_on: i.measuredOn,
      who5_q1: i.q1,
      who5_q2: i.q2,
      who5_q3: i.q3,
      who5_q4: i.q4,
      who5_q5: i.q5,
      who5_score: score,
      notes: i.notes ?? null,
    },
    { onConflict: "measured_on" },
  );
  if (error) return failed("Enregistrement refusé", error);

  for (const path of ["/", "/bilan", "/saisir"]) revalidatePath(path);
  return {
    ok: true,
    message:
      score < 52
        ? `WHO-5 à ${score}/100 — sous le seuil OMS de bien-être faible (52). Si ça persiste deux semaines, ce n'est plus une donnée : parles-en à quelqu'un.`
        : `WHO-5 à ${score}/100 enregistré.`,
  };
}

export async function saveBloodPressure(raw: unknown): Promise<SaveResult> {
  const parsed = bloodPressureSchema.safeParse(raw);
  if (!parsed.success) return invalidInput(parsed.error);
  const i = parsed.data;
  const { systolic, diastolic } = meanBloodPressure(i);

  const detail =
    [i.sys1 != null && i.dia1 != null ? `${i.sys1}/${i.dia1}` : null,
     `${i.sys2}/${i.dia2}`,
     `${i.sys3}/${i.dia3}`]
      .filter(Boolean)
      .join(" · ");

  // `vitals_daily` est une table de saisie manuelle : elle prime sur l'import
  // (voir lib/metrics/registry.ts). On n'écrit que les champs renseignés.
  const fields: Record<string, unknown> = {
    measured_on: i.measuredOn,
    bp_systolic: systolic,
    bp_diastolic: diastolic,
  };
  if (i.pulse != null) fields.rhr = i.pulse;

  const { error } = await serverDb()
    .from("vitals_daily")
    // @ts-expect-error — objet construit dynamiquement, colonnes vérifiées ci-dessus
    .upsert(fields, { onConflict: "measured_on" });

  if (error) return failed("Enregistrement refusé", error);

  for (const path of ["/", "/cardio", "/saisir"]) revalidatePath(path);
  return {
    ok: true,
    message: `Tension ${systolic}/${diastolic} enregistrée — moyenne des deux dernières mesures (${detail}).`,
  };
}
