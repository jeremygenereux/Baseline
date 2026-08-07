"use server";

import { revalidatePath } from "next/cache";

import { serverDb } from "@/lib/supabase/server";
import type { Period } from "@/lib/rules/bilan";

/**
 * « Terminer le bilan » — le seul geste qui compte comme un rendez-vous tenu.
 *
 * Parcourir les scènes ne suffit pas : c'est le bouton final qui inscrit la
 * date, et c'est cette date qui permet à l'accueil de dire « dû depuis
 * 3 jours » sans l'inventer.
 */
export async function completeBilan(period: Period): Promise<void> {
  const today = new Date().toLocaleDateString("en-CA");

  const { error } = await serverDb()
    .from("bilan_run")
    .upsert({ period, completed_on: today }, { onConflict: "period,completed_on" });

  // Une trace qui échoue ne doit pas bloquer la sortie du parcours — mais
  // elle ne doit pas non plus disparaître sans bruit.
  if (error) console.error(`bilan_run non inscrit — ${error.message}`);

  for (const path of ["/", "/bilan"]) revalidatePath(path);
}
