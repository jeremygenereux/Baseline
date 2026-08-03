/**
 * BASELINE — seed hockey (§9).
 *
 * Lit le JSON produit par `scripts/parse-numbers.py` et l'insère dans Supabase,
 * puis relit les vues d'agrégation pour vérifier que ce qui est en base
 * reproduit bien les onglets du fichier Numbers.
 *
 *   npm run seed:hockey
 *
 * Les lignes dont `period_label = 'E'` sont l'échauffement : elles sont
 * importées mais exclues des agrégations par `v_hockey_game_summary`.
 */

import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !key) {
  console.error("NEXT_PUBLIC_SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY sont requis.");
  process.exit(1);
}

interface Payload {
  games: Record<string, unknown>[];
  periods: Record<string, unknown>[];
  shifts: Record<string, unknown>[];
  skipped: { sheet: string; game_id: string; reason: string; shifts: number }[];
}

const source = process.argv[2] ?? "data/hockey.json";
const data = JSON.parse(readFileSync(source, "utf-8")) as Payload;

const db = createClient(url, key, { auth: { persistSession: false } });

function check(label: string, error: { message: string } | null): void {
  if (error) {
    console.error(`✗ ${label} — ${error.message}`);
    process.exit(1);
  }
  console.log(`✓ ${label}`);
}

// Les feuilles écartées par le parseur sont rapportées, jamais avalées en
// silence : une ligne manquante doit se voir.
for (const s of data.skipped) {
  console.log(`⚠ feuille « ${s.sheet} » écartée (${s.shifts} shifts) : ${s.reason}`);
}

// Réimport idempotent : les shifts et périodes repartent du match, qui cascade.
const ids = data.games.map((g) => g.id as string);
await db.from("hockey_game").delete().in("id", ids);

check("matchs", (await db.from("hockey_game").insert(data.games)).error);
check("périodes", (await db.from("hockey_period").insert(data.periods)).error);
check("shifts", (await db.from("hockey_shift").insert(data.shifts)).error);

// ─────────────────────────────────────────────────────────────
// Contrôle — on relit les vues, pas les tables
// ─────────────────────────────────────────────────────────────

const { data: summary, error: viewErr } = await db
  .from("v_hockey_game_summary")
  .select("id, played_on, week_no, shift_count, toi_s, ice_share, p_, distance_total_m, vmax_avg")
  .order("played_on");
check("lecture de v_hockey_game_summary", viewErr);

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

console.log("\nMatch            sem  shifts   TOI   glace  pts  distance   Vmax moy.");
for (const g of summary ?? []) {
  console.log(
    `${g.id}  S${String(g.week_no).padStart(2)}  ` +
      `${String(g.shift_count).padStart(6)}  ${mmss(g.toi_s).padStart(5)}  ` +
      `${(g.ice_share * 100).toFixed(1).padStart(5)}%  ${String(g.p_).padStart(3)}  ` +
      `${Math.round(g.distance_total_m).toString().padStart(6)} m  ` +
      `${g.vmax_avg.toFixed(1).padStart(6)} km/h`,
  );
}

const { data: season } = await db
  .from("v_hockey_season_summary")
  .select("season, calibre, games, shift_count, toi_s, p_, sog, plus_minus, pass_pct");

console.log("\nSaison :");
for (const s of season ?? []) {
  console.log(
    `  ${s.season} calibre ${s.calibre} — ${s.games} matchs · ${s.shift_count} shifts · ` +
      `TOI ${mmss(s.toi_s)} · ${s.p_} pts · ${s.sog} tirs cadrés · ${s.plus_minus} +/- · ` +
      `passes réussies ${s.pass_pct == null ? "—" : `${(s.pass_pct * 100).toFixed(0)} %`}`,
  );
}

// Les shifts d'échauffement doivent être en base mais hors agrégats.
const { count: total } = await db
  .from("hockey_shift")
  .select("*", { count: "exact", head: true });
const { count: warmups } = await db
  .from("hockey_shift")
  .select("*", { count: "exact", head: true })
  .eq("period_label", "E");
const counted = (summary ?? []).reduce((a, g) => a + g.shift_count, 0);

console.log(
  `\n${total} shifts en base · ${warmups} d'échauffement importés mais exclus · ` +
    `${counted} comptés dans les agrégats.`,
);
