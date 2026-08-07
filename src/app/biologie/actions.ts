"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { serverDb } from "@/lib/supabase/server";
import { LAB_BUCKET } from "@/lib/data/biology";

export interface PanelResult {
  ok: boolean;
  message: string;
  panelId?: string;
  saved?: number;
  fieldErrors?: Record<string, string[]>;
}

const optionalNumber = z.preprocess(
  (v) => (v === "" || v == null ? null : Number(String(v).replace(",", "."))),
  z.number().finite().nullable(),
);

const resultSchema = z.object({
  code: z.string().trim().min(1),
  value: z.preprocess(
    (v) => (v === "" || v == null ? null : Number(String(v).replace(",", "."))),
    z.number().finite().nullable(),
  ),
  unit: z.string().trim().nullable().optional(),
  refLow: optionalNumber,
  refHigh: optionalNumber,
  labFlag: z.string().trim().nullable().optional(),
});

const panelSchema = z.object({
  kind: z.enum(["blood", "cpet", "urine", "imaging", "other"]).default("blood"),
  protocol: z.string().trim().nullable().optional(),
  performedBy: z.string().trim().nullable().optional(),
  drawnOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date attendue AAAA-MM-JJ"),
  lab: z.string().trim().nullable(),
  orderedBy: z.string().trim().nullable(),
  fasting: z.boolean(),
  notes: z.string().trim().nullable(),
  results: z.array(resultSchema),
});

export async function savePanel(raw: unknown): Promise<PanelResult> {
  const parsed = panelSchema.safeParse(raw);
  if (!parsed.success) {
    const fieldErrors: Record<string, string[]> = {};
    for (const issue of parsed.error.issues) {
      (fieldErrors[issue.path.join(".") || "_"] ??= []).push(issue.message);
    }
    return { ok: false, message: "Saisie incomplète ou hors bornes.", fieldErrors };
  }

  const input = parsed.data;
  // Un marqueur sans valeur n'est pas un zéro : il n'a simplement pas été
  // dosé. On ne l'écrit pas.
  const filled = input.results.filter((r) => r.value != null);
  if (filled.length === 0) {
    return { ok: false, message: "Aucun marqueur renseigné." };
  }

  const db = serverDb();

  const { data: panel, error: panelErr } = await db
    .from("lab_panel")
    .upsert(
      {
        drawn_on: input.drawnOn,
        kind: input.kind,
        protocol: input.protocol ?? null,
        performed_by: input.performedBy ?? null,
        lab: input.lab,
        ordered_by: input.orderedBy,
        fasting: input.fasting,
        notes: input.notes,
      },
      { onConflict: "drawn_on,lab,kind" },
    )
    .select("id")
    .single();

  if (panelErr || !panel) {
    return { ok: false, message: `Bilan refusé — ${panelErr?.message ?? "inconnu"}` };
  }

  const { error } = await db.from("panel_result").upsert(
    filled.map((r) => ({
      panel_id: panel.id,
      code: r.code,
      value: r.value as number,
      unit: r.unit || null,
      ref_low: r.refLow,
      ref_high: r.refHigh,
      lab_flag: r.labFlag || null,
    })),
    { onConflict: "panel_id,code" },
  );

  if (error) return { ok: false, message: `Résultats refusés — ${error.message}` };

  revalidatePath("/biologie");
  return {
    ok: true,
    panelId: panel.id,
    saved: filled.length,
    message: `${filled.length} marqueur${filled.length > 1 ? "s" : ""} enregistré${filled.length > 1 ? "s" : ""}.`,
  };
}

const MAX_PDF_BYTES = 25 * 1024 * 1024;

export async function uploadLabReport(form: FormData): Promise<PanelResult> {
  const file = form.get("file");
  const panelId = String(form.get("panelId") ?? "");

  if (!panelId) return { ok: false, message: "Bilan cible manquant." };
  if (!(file instanceof File) || file.size === 0) {
    return { ok: false, message: "Aucun fichier reçu." };
  }
  if (file.type !== "application/pdf" && !/\.pdf$/i.test(file.name)) {
    return { ok: false, message: "Seuls les PDF sont acceptés." };
  }
  if (file.size > MAX_PDF_BYTES) {
    return {
      ok: false,
      message: `Fichier trop lourd (${(file.size / 1e6).toFixed(1)} Mo, max 25 Mo).`,
    };
  }

  const db = serverDb();
  const path = `${panelId}-${Date.now()}.pdf`;

  const { error: upErr } = await db.storage
    .from(LAB_BUCKET)
    .upload(path, await file.arrayBuffer(), {
      contentType: "application/pdf",
      upsert: false,
    });
  if (upErr) return { ok: false, message: `Téléversement refusé — ${upErr.message}` };

  const { error } = await db
    .from("lab_panel")
    .update({ storage_path: path, original_name: file.name })
    .eq("id", panelId);

  if (error) {
    await db.storage.from(LAB_BUCKET).remove([path]);
    return { ok: false, message: `Enregistrement refusé — ${error.message}` };
  }

  revalidatePath("/biologie");
  return { ok: true, panelId, message: "Rapport archivé." };
}
