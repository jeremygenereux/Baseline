"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { serverDb } from "@/lib/supabase/server";
import { CSV_COLUMNS } from "@/lib/hockey-csv";

/** §6.4 — import CSV, après prévisualisation côté client. */

const gameSchema = z.object({
  id: z
    .string()
    .trim()
    .min(3, "Identifiant requis")
    .regex(/^[A-Za-z0-9._-]+$/, "Lettres, chiffres, points, tirets"),
  playedOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date attendue AAAA-MM-JJ"),
  season: z.string().trim().min(1, "Saison requise"),
  calibre: z.string().trim().nullable(),
  league: z.string().trim().nullable(),
  weekNo: z.coerce.number().int().min(1).max(60).nullable(),
  opponent: z.string().trim().min(1, "Adversaire requis"),
  isHome: z.boolean(),
  scoreFor: z.coerce.number().int().min(0).max(99).nullable(),
  scoreAgainst: z.coerce.number().int().min(0).max(99).nullable(),
  venue: z.string().trim().nullable(),
  surface: z.string().trim().nullable(),
  city: z.string().trim().nullable(),
  videoUrl: z.string().trim().url("URL invalide").nullable().or(z.literal("").transform(() => null)),
});

/**
 * Les lignes viennent du navigateur : on les valide plutôt que de les caster.
 * Le schéma est dérivé des 36 colonnes déclarées, donc il suit le parseur.
 */
const int = z.number().int().nullable().catch(null);
const dec = z.number().nullable().catch(null);
const txt = z.string().nullable().catch(null);

const shiftRowSchema = z.object(
  Object.fromEntries(
    CSV_COLUMNS.map((c) => [
      c.field,
      c.kind === "text"
        ? txt
        : c.kind === "bool"
          ? z.boolean().catch(false)
          : c.kind === "number"
            ? dec
            : int,
    ]),
  ) as Record<string, z.ZodTypeAny>,
);

type ShiftInsert = Record<string, string | number | boolean | null>;

const importSchema = z.object({
  mode: z.enum(["new", "existing"]),
  gameId: z.string().trim().min(1).optional(),
  game: gameSchema.optional(),
  /** Lignes déjà parsées et prévisualisées par le client. */
  rows: z.array(z.record(z.string(), z.unknown())).min(1, "Aucune présence à importer"),
  /** Remplacer les présences existantes de ce match. */
  replace: z.boolean(),
});

export interface ImportResult {
  ok: boolean;
  message: string;
  gameId?: string;
  inserted?: number;
  fieldErrors?: Record<string, string[]>;
}

export async function importShifts(raw: unknown): Promise<ImportResult> {
  const parsed = importSchema.safeParse(raw);
  if (!parsed.success) {
    const fieldErrors: Record<string, string[]> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path.join(".") || "_";
      (fieldErrors[key] ??= []).push(issue.message);
    }
    return { ok: false, message: "Import refusé : saisie incomplète.", fieldErrors };
  }

  const input = parsed.data;
  const db = serverDb();

  let gameId: string;

  if (input.mode === "new") {
    if (!input.game) return { ok: false, message: "Métadonnées du match manquantes." };
    const g = input.game;
    gameId = g.id;

    const { error } = await db.from("hockey_game").upsert(
      {
        id: g.id,
        played_on: g.playedOn,
        season: g.season,
        calibre: g.calibre,
        league: g.league,
        week_no: g.weekNo,
        team_home: g.isHome ? "La Puck Patrouille" : g.opponent,
        team_away: g.isHome ? g.opponent : "La Puck Patrouille",
        score_home: g.isHome ? g.scoreFor : g.scoreAgainst,
        score_away: g.isHome ? g.scoreAgainst : g.scoreFor,
        is_home: g.isHome,
        venue: g.venue,
        surface: g.surface,
        city: g.city,
        video_url: g.videoUrl,
      },
      { onConflict: "id" },
    );
    if (error) return { ok: false, message: `Match refusé — ${error.message}` };
  } else {
    if (!input.gameId) return { ok: false, message: "Match cible manquant." };
    gameId = input.gameId;
    const { data } = await db
      .from("hockey_game")
      .select("id")
      .eq("id", gameId)
      .maybeSingle();
    if (!data) return { ok: false, message: `Match ${gameId} introuvable.` };
  }

  if (input.replace) {
    const { error } = await db.from("hockey_shift").delete().eq("game_id", gameId);
    if (error) return { ok: false, message: `Suppression refusée — ${error.message}` };
  }

  const rows: ShiftInsert[] = input.rows.map((row) => {
    const clean = shiftRowSchema.parse(row) as ShiftInsert;
    // `start_time` / `end_time` arrivent en heure murale : sans date fiable,
    // on ne devine pas l'instant. Ils restent vides plutôt que faux.
    delete clean.start_time;
    delete clean.end_time;
    return { ...clean, game_id: gameId };
  });

  const { error, count } = await db
    .from("hockey_shift")
    // Le schéma ci-dessus garantit la forme ; Supabase ne peut pas l'inférer
    // depuis un objet construit dynamiquement.
    .insert(rows as never, { count: "exact" });

  if (error) return { ok: false, message: `Présences refusées — ${error.message}` };

  revalidatePath("/hockey");
  revalidatePath(`/hockey/${gameId}`);

  return {
    ok: true,
    gameId,
    inserted: count ?? rows.length,
    message: `${count ?? rows.length} présences importées dans ${gameId}.`,
  };
}
