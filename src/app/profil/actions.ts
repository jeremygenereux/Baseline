"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { serverDb } from "@/lib/supabase/server";
import { AVATAR_BUCKET, SCAN_BUCKET, loadProfile } from "@/lib/data/profile";
import { checkMesh } from "@/lib/obj-mesh";

export interface ActionResult {
  ok: boolean;
  message: string;
  fieldErrors?: Record<string, string[]>;
}

function issues(error: z.ZodError): ActionResult {
  const fieldErrors: Record<string, string[]> = {};
  for (const issue of error.issues) {
    (fieldErrors[issue.path.join(".") || "_"] ??= []).push(issue.message);
  }
  return { ok: false, message: "Saisie incomplète ou hors bornes.", fieldErrors };
}

const optionalText = z
  .string()
  .trim()
  .transform((v) => (v === "" ? null : v))
  .nullable();

const optionalInt = (min: number, max: number) =>
  z.preprocess(
    (v) => (v === "" || v == null ? null : Number(v)),
    z.number().int().min(min).max(max).nullable(),
  );

// ─────────────────────────────────────────────────────────────
// Profil
// ─────────────────────────────────────────────────────────────

const profileSchema = z.object({
  fullName: z.string().trim().min(1, "Nom requis"),
  dob: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date attendue AAAA-MM-JJ"),
  heightCm: z.preprocess(
    (v) => (v === "" || v == null ? null : Number(v)),
    z.number().min(80, "Taille invalide").max(250, "Taille invalide"),
  ),
  sex: optionalText,
  bloodType: optionalText,
  email: z.union([z.literal(""), z.string().email("Courriel invalide")]).transform((v) => v || null),
  phone: optionalText,
  emergencyName: optionalText,
  emergencyPhone: optionalText,
  allergies: optionalText,
  conditions: optionalText,
  notes: optionalText,
  // Repères physiologiques : ce sont des mesures, on les borne largement.
  hrMax: optionalInt(120, 230),
  hrMaxIsDefault: z.boolean(),
  hrRestBase: optionalInt(25, 120),
  vt1Hr: optionalInt(80, 220),
  z2CeilingHr: optionalInt(80, 200),
  // Postgres rend un `time` sous la forme `23:00:00`. N'accepter que `HH:MM`
  // rendait le profil définitivement insauvegardable dès qu'une heure de
  // coucher existait — et le message ne disait pas quel champ fautait.
  habitualBedtime: z.preprocess(
    (v) => (v == null ? "" : String(v).trim()),
    z
      .string()
      .refine((v) => v === "" || /^\d{2}:\d{2}(:\d{2})?$/.test(v), "Heure attendue HH:MM")
      .transform((v) => (v === "" ? null : v.slice(0, 5))),
  ),
});

export async function saveProfile(raw: unknown): Promise<ActionResult> {
  const parsed = profileSchema.safeParse(raw);
  if (!parsed.success) return issues(parsed.error);
  const p = parsed.data;

  const db = serverDb();
  const existing = await loadProfile();

  const payload = {
    full_name: p.fullName,
    dob: p.dob,
    height_cm: p.heightCm,
    sex: p.sex,
    blood_type: p.bloodType,
    email: p.email,
    phone: p.phone,
    emergency_name: p.emergencyName,
    emergency_phone: p.emergencyPhone,
    allergies: p.allergies,
    conditions: p.conditions,
    notes: p.notes,
    hr_max: p.hrMax,
    hr_max_is_default: p.hrMaxIsDefault,
    hr_rest_base: p.hrRestBase,
    vt1_hr: p.vt1Hr,
    z2_ceiling_hr: p.z2CeilingHr,
    habitual_bedtime: p.habitualBedtime,
    updated_at: new Date().toISOString(),
  };

  const { error } = existing.id
    ? await db.from("athlete_profile").update(payload).eq("id", existing.id)
    : await db.from("athlete_profile").insert(payload);

  if (error) return { ok: false, message: `Enregistrement refusé — ${error.message}` };

  revalidatePath("/profil");
  revalidatePath("/", "layout");
  return { ok: true, message: "Profil enregistré." };
}

// ─────────────────────────────────────────────────────────────
// Objectifs
// ─────────────────────────────────────────────────────────────

const goalSchema = z
  .object({
    metric: z.string().trim().min(1),
    label: z.string().trim().min(1, "Libellé requis"),
    unit: optionalText,
    suggestedMin: z.preprocess(
      (v) => (v === "" || v == null ? null : Number(v)),
      z.number().finite().nullable(),
    ).optional(),
    suggestedMax: z.preprocess(
      (v) => (v === "" || v == null ? null : Number(v)),
      z.number().finite().nullable(),
    ).optional(),
    suggestionBasis: optionalText.optional(),
    targetMin: z.preprocess(
      (v) => (v === "" || v == null ? null : Number(v)),
      z.number().finite().nullable(),
    ),
    targetMax: z.preprocess(
      (v) => (v === "" || v == null ? null : Number(v)),
      z.number().finite().nullable(),
    ),
    active: z.boolean(),
    notes: optionalText,
  })
  .refine(
    (g) => g.targetMin == null || g.targetMax == null || g.targetMin <= g.targetMax,
    { message: "Le minimum doit être sous le maximum.", path: ["targetMin"] },
  )
  .refine((g) => !g.active || g.targetMin != null || g.targetMax != null, {
    message: "Un objectif actif a besoin d'au moins une borne.",
    path: ["targetMin"],
  });

export async function saveGoal(raw: unknown): Promise<ActionResult> {
  const parsed = goalSchema.safeParse(raw);
  if (!parsed.success) return issues(parsed.error);
  const g = parsed.data;

  const { error } = await serverDb()
    .from("goal")
    .upsert(
      {
        metric: g.metric,
        label: g.label,
        unit: g.unit,
        target_min: g.targetMin,
        target_max: g.targetMax,
        suggested_min: g.suggestedMin ?? null,
        suggested_max: g.suggestedMax ?? null,
        suggestion_basis: g.suggestionBasis ?? null,
        active: g.active,
        notes: g.notes,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "metric" },
    );

  if (error) return { ok: false, message: `Objectif refusé — ${error.message}` };

  revalidatePath("/profil");
  revalidatePath("/");
  return { ok: true, message: `Objectif « ${g.label} » enregistré.` };
}

export async function deleteGoal(metric: string): Promise<ActionResult> {
  const { error } = await serverDb().from("goal").delete().eq("metric", metric);
  if (error) return { ok: false, message: `Suppression refusée — ${error.message}` };
  revalidatePath("/profil");
  revalidatePath("/");
  return { ok: true, message: "Objectif supprimé." };
}

// ─────────────────────────────────────────────────────────────
// Photo de profil
// ─────────────────────────────────────────────────────────────

const AVATAR_TYPES = ["image/jpeg", "image/png", "image/webp"];
const AVATAR_MAX_BYTES = 5 * 1024 * 1024;

export async function uploadAvatar(form: FormData): Promise<ActionResult> {
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return { ok: false, message: "Aucun fichier reçu." };
  }
  if (!AVATAR_TYPES.includes(file.type)) {
    return { ok: false, message: `Format refusé (${file.type || "inconnu"}). JPEG, PNG ou WebP.` };
  }
  if (file.size > AVATAR_MAX_BYTES) {
    return { ok: false, message: `Fichier trop lourd (${(file.size / 1e6).toFixed(1)} Mo, max 5 Mo).` };
  }

  const db = serverDb();
  const profile = await loadProfile();
  const ext = file.type.split("/")[1].replace("jpeg", "jpg");
  const path = `avatar-${Date.now()}.${ext}`;

  const { error: upErr } = await db.storage
    .from(AVATAR_BUCKET)
    .upload(path, await file.arrayBuffer(), { contentType: file.type, upsert: true });
  if (upErr) return { ok: false, message: `Téléversement refusé — ${upErr.message}` };

  if (profile.id) {
    await db.from("athlete_profile").update({ avatar_path: path }).eq("id", profile.id);
    // L'ancienne photo n'a plus de raison d'occuper le bucket.
    if (profile.avatarPath && profile.avatarPath !== path) {
      await db.storage.from(AVATAR_BUCKET).remove([profile.avatarPath]);
    }
  }

  revalidatePath("/profil");
  revalidatePath("/", "layout");
  return { ok: true, message: "Photo mise à jour." };
}

// ─────────────────────────────────────────────────────────────
// Maillage 3D
// ─────────────────────────────────────────────────────────────

const MESH_MAX_BYTES = 50 * 1024 * 1024;

export async function uploadMesh(form: FormData): Promise<ActionResult> {
  const file = form.get("file");
  const capturedOn = String(form.get("capturedOn") ?? "");
  const source = String(form.get("source") ?? "zozofit");

  if (!(file instanceof File) || file.size === 0) {
    return { ok: false, message: "Aucun fichier reçu." };
  }
  if (!/\.obj$/i.test(file.name)) {
    return { ok: false, message: "Seuls les fichiers .obj sont acceptés." };
  }
  if (file.size > MESH_MAX_BYTES) {
    return { ok: false, message: `Fichier trop lourd (${(file.size / 1e6).toFixed(1)} Mo, max 50 Mo).` };
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(capturedOn)) {
    return { ok: false, message: "Date de capture requise (AAAA-MM-JJ)." };
  }

  const text = await file.text();
  const profile = await loadProfile();

  // Le contrôle d'échelle avant l'écriture : un maillage hors échelle produit
  // un avatar plausible et des comparaisons fausses.
  const check = checkMesh(text, profile.heightCm);
  if (!check.ok) {
    return { ok: false, message: `Maillage refusé — ${check.reason}` };
  }

  const db = serverDb();
  const path = `${capturedOn}-${Date.now()}.obj`;

  const { error: upErr } = await db.storage
    .from(SCAN_BUCKET)
    .upload(path, text, { contentType: "model/obj", upsert: false });
  if (upErr) return { ok: false, message: `Téléversement refusé — ${upErr.message}` };

  const { stats, scale, heightM } = check;
  const { error } = await db.from("body_mesh").insert({
    captured_on: capturedOn,
    storage_path: path,
    original_name: file.name,
    source,
    file_bytes: file.size,
    vertex_count: stats.vertexCount,
    face_count: stats.faceCount,
    height_m: heightM,
    width_m: (stats.max[0] - stats.min[0]) * scale,
    depth_m: (stats.max[2] - stats.min[2]) * scale,
    notes: check.scaleNote,
  });

  if (error) {
    await db.storage.from(SCAN_BUCKET).remove([path]);
    return { ok: false, message: `Enregistrement refusé — ${error.message}` };
  }

  revalidatePath("/corps");
  return {
    ok: true,
    message:
      `Maillage importé : ${stats.vertexCount.toLocaleString("fr-CA")} sommets, ` +
      `${heightM.toFixed(3).replace(".", ",")} m (${check.scaleNote}).`,
  };
}

export async function deleteMesh(id: string): Promise<ActionResult> {
  const db = serverDb();
  const { data } = await db
    .from("body_mesh")
    .select("storage_path")
    .eq("id", id)
    .maybeSingle();

  const { error } = await db.from("body_mesh").delete().eq("id", id);
  if (error) return { ok: false, message: `Suppression refusée — ${error.message}` };
  if (data?.storage_path) {
    await db.storage.from(SCAN_BUCKET).remove([data.storage_path]);
  }

  revalidatePath("/corps");
  return { ok: true, message: "Maillage supprimé." };
}

// ─────────────────────────────────────────────────────────────
// Préférences d'unités
//
// Ces réglages ne touchent AUCUNE donnée : la base reste en SI et la
// conversion vit au bord. Changer d'unité ne réécrit rien.
// ─────────────────────────────────────────────────────────────

const unitsSchema = z.object({
  mass: z.enum(["kg", "lb"]),
  height: z.enum(["cm", "ftin"]),
  distance: z.enum(["km", "mi"]),
  temp: z.enum(["C", "F"]),
  volume: z.enum(["ml", "floz"]),
  energy: z.enum(["kcal", "kJ"]),
  speed: z.enum(["kmh", "mph"]),
  activityLevel: z.enum(["sedentary", "light", "moderate", "active", "very_active"]),
});

export async function saveUnits(raw: unknown): Promise<ActionResult> {
  const parsed = unitsSchema.safeParse(raw);
  if (!parsed.success) return issues(parsed.error);
  const u = parsed.data;

  const profile = await loadProfile();
  if (!profile.id) return { ok: false, message: "Aucun profil à mettre à jour." };

  const { error } = await serverDb()
    .from("athlete_profile")
    .update({
      unit_mass: u.mass,
      unit_height: u.height,
      unit_distance: u.distance,
      unit_temp: u.temp,
      unit_volume: u.volume,
      unit_energy: u.energy,
      unit_speed: u.speed,
      activity_level: u.activityLevel,
      updated_at: new Date().toISOString(),
    })
    .eq("id", profile.id);

  if (error) return { ok: false, message: `Préférences refusées — ${error.message}` };

  revalidatePath("/", "layout");
  return { ok: true, message: "Préférences enregistrées." };
}
