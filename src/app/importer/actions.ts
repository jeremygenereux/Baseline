"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { serverDb } from "@/lib/supabase/server";
import { METRICS } from "@/lib/health-import/catalog";

/**
 * Écriture d'un import Apple Santé.
 *
 * Le fichier d'export n'arrive jamais ici : le navigateur l'a lu, agrégé, et
 * n'envoie que le résultat quotidien. On reçoit des lots plutôt qu'un seul
 * envoi — cinq ans de données dépassent la limite de corps d'une Server Action,
 * et un lot permet d'afficher une progression honnête.
 */

const METRIC_KEYS = new Set(METRICS.map((m) => m.key));

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

const metricSchema = z.object({
  day,
  metric: z.string().min(1),
  value: z.number().finite(),
  samples: z.number().int().nonnegative(),
  sources: z.array(z.string()),
});

const sleepSchema = z.object({
  day,
  totalMin: z.number().int().nonnegative(),
  coreMin: z.number().int().nonnegative(),
  deepMin: z.number().int().nonnegative(),
  remMin: z.number().int().nonnegative(),
  awakeMin: z.number().int().nonnegative(),
  inBedMin: z.number().int().nonnegative(),
  bedtimeHour: z.number().nullable(),
  wakeHour: z.number().nullable(),
  segments: z.number().int().nonnegative(),
});

const workoutSchema = z.object({
  activity: z.string().min(1),
  startedAt: z.string().min(1),
  endedAt: z.string().min(1),
  durationMin: z.number().finite(),
  distanceKm: z.number().finite().nullable(),
  energyKcal: z.number().finite().nullable(),
  avgHr: z.number().int().nullable(),
  maxHr: z.number().int().nullable(),
  source: z.string(),
});

export interface BatchStart {
  ok: boolean;
  message: string;
  batchId?: string;
}

/**
 * Le catalogue vit dans le code : la base doit s'y aligner à chaque import,
 * sinon une clé ajoutée en TypeScript ferait échouer l'écriture sur une clé
 * étrangère absente.
 */
export async function startImport(exportDate: string | null): Promise<BatchStart> {
  const db = serverDb();

  const { error: catalogError } = await db.from("health_metric").upsert(
    METRICS.map((m) => ({
      key: m.key,
      label: m.label,
      unit: m.unit,
      category: m.category,
      agg: m.agg,
      decimals: m.decimals,
      note: m.note ?? null,
    })),
    { onConflict: "key" },
  );
  if (catalogError) {
    return { ok: false, message: `Catalogue des mesures — ${catalogError.message}` };
  }

  const { data, error } = await db
    .from("import_batch")
    .insert({ provider: "apple_health", export_date: exportDate })
    .select("id")
    .single();

  if (error) return { ok: false, message: `Ouverture de l'import impossible — ${error.message}` };
  return { ok: true, message: "Import ouvert.", batchId: data.id };
}

export interface ChunkResult {
  ok: boolean;
  message: string;
  written: number;
  /** Valeurs laissées en place parce qu'elles avaient été saisies à la main. */
  skipped: number;
}

/** L'archive : tout ce qu'Apple a donné, sans arbitrage. */
export async function pushMetrics(rows: unknown): Promise<ChunkResult> {
  const parsed = z.array(metricSchema).safeParse(rows);
  if (!parsed.success) {
    return { ok: false, message: "Lot de mesures mal formé.", written: 0, skipped: 0 };
  }

  const unknown = parsed.data.find((r) => !METRIC_KEYS.has(r.metric));
  if (unknown) {
    return {
      ok: false,
      message: `Mesure hors catalogue : ${unknown.metric}`,
      written: 0,
      skipped: 0,
    };
  }

  const db = serverDb();
  const { error } = await db.from("health_daily").upsert(
    parsed.data.map((r) => ({
      measured_on: r.day,
      metric: r.metric,
      value: r.value,
      samples: r.samples,
      sources: r.sources,
    })),
    { onConflict: "measured_on,metric" },
  );

  if (error) return { ok: false, message: `Écriture des mesures — ${error.message}`, written: 0, skipped: 0 };
  return { ok: true, message: "Lot écrit.", written: parsed.data.length, skipped: 0 };
}

export async function pushSleep(rows: unknown): Promise<ChunkResult> {
  const parsed = z.array(sleepSchema).safeParse(rows);
  if (!parsed.success) {
    return { ok: false, message: "Lot de nuits mal formé.", written: 0, skipped: 0 };
  }

  const db = serverDb();
  const { error } = await db.from("sleep_night").upsert(
    parsed.data.map((n) => ({
      night_on: n.day,
      total_min: n.totalMin,
      core_min: n.coreMin,
      deep_min: n.deepMin,
      rem_min: n.remMin,
      awake_min: n.awakeMin,
      in_bed_min: n.inBedMin,
      bedtime_hour: n.bedtimeHour,
      wake_hour: n.wakeHour,
      segments: n.segments,
      source: "apple_health",
    })),
    { onConflict: "night_on" },
  );

  if (error) return { ok: false, message: `Écriture du sommeil — ${error.message}`, written: 0, skipped: 0 };
  return { ok: true, message: "Lot écrit.", written: parsed.data.length, skipped: 0 };
}

export async function pushWorkouts(rows: unknown): Promise<ChunkResult> {
  const parsed = z.array(workoutSchema).safeParse(rows);
  if (!parsed.success) {
    return { ok: false, message: "Lot de séances mal formé.", written: 0, skipped: 0 };
  }

  const db = serverDb();
  const { error } = await db.from("health_workout").upsert(
    parsed.data.map((w) => ({
      started_at: w.startedAt,
      ended_at: w.endedAt,
      activity: w.activity,
      duration_min: w.durationMin,
      distance_km: w.distanceKm,
      energy_kcal: w.energyKcal,
      avg_hr: w.avgHr,
      max_hr: w.maxHr,
      source: w.source,
    })),
    { onConflict: "started_at,activity,source" },
  );

  if (error) return { ok: false, message: `Écriture des séances — ${error.message}`, written: 0, skipped: 0 };
  return { ok: true, message: "Lot écrit.", written: parsed.data.length, skipped: 0 };
}

export interface FinishInput {
  batchId: string;
  recordsSeen: number;
  daysWritten: number;
  firstDay: string | null;
  lastDay: string | null;
  unmapped: { type: string; count: number }[];
  badUnits: { type: string; unit: string; count: number }[];
}

export async function finishImport(input: FinishInput): Promise<{ ok: boolean; message: string }> {
  const db = serverDb();
  const { error } = await db
    .from("import_batch")
    .update({
      records_seen: input.recordsSeen,
      days_written: input.daysWritten,
      first_day: input.firstDay,
      last_day: input.lastDay,
      // Se voir ignorer des données vaut mieux que de les perdre en silence.
      unmapped: input.unmapped.slice(0, 200),
      skipped: input.badUnits.slice(0, 200),
    })
    .eq("id", input.batchId);

  if (error) return { ok: false, message: `Clôture de l'import — ${error.message}` };

  for (const path of ["/", "/corps", "/recuperation", "/importer", "/sante"]) {
    revalidatePath(path);
  }
  return { ok: true, message: "Import terminé." };
}

/**
 * Écrit les scans ZOZO parsés côté client (SI, déjà convertis).
 *
 * `zozo_scan` est une table machine : l'upsert par horodatage rend l'import
 * rejouable — redéposer le même CSV ne crée rien, il met à jour.
 */
export async function pushZozoScans(
  scans: import("@/lib/health-import/zozo").ZozoScan[],
): Promise<{ ok: boolean; message: string; written: number }> {
  if (!Array.isArray(scans) || scans.length === 0) {
    return { ok: false, message: "Aucun scan dans le fichier.", written: 0 };
  }
  if (scans.length > 500) {
    return { ok: false, message: "Trop de scans d'un coup (max 500).", written: 0 };
  }

  const db = serverDb();
  const rows = scans.map((s) => ({
    measured_at: s.measuredAt,
    height_cm: s.heightCm,
    weight_kg: s.weightKg,
    body_fat_pct: s.bodyFatPct,
    bmi: s.bmi,
    ...s.circumferencesCm,
  }));

  const { error } = await db
    .from("zozo_scan")
    .upsert(rows, { onConflict: "measured_at" });
  if (error) return { ok: false, message: `Écriture des scans — ${error.message}`, written: 0 };

  for (const path of ["/", "/corps", "/sante", "/bilan"]) revalidatePath(path);
  return {
    ok: true,
    message: `${rows.length} scan${rows.length > 1 ? "s" : ""} ZOZO enregistré${rows.length > 1 ? "s" : ""}.`,
    written: rows.length,
  };
}
