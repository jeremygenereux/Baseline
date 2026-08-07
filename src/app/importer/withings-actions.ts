"use server";

import { revalidatePath } from "next/cache";

import { connect, disconnect, sync, type SyncResult } from "@/lib/data/withings";
import { credentials } from "@/lib/withings/client";
import { authorizeUrl, extractCode } from "@/lib/withings/urls";

/**
 * Connexion Withings.
 *
 * Le consentement se donne sur le site de Withings, jamais ici : BaseLine ne
 * voit à aucun moment tes identifiants de compte. Elle ne reçoit qu'un code à
 * usage unique, qu'elle échange contre des jetons.
 */

export interface WithingsActionResult {
  ok: boolean;
  message: string;
  sync?: SyncResult;
}

/**
 * L'URL de consentement, avec un état anti-rejeu.
 *
 * L'état revient tel quel dans la redirection : il permet de vérifier que le
 * code reçu répond bien à la demande qu'on vient d'émettre.
 */
export async function beginAuthorization(): Promise<
  { ok: true; url: string; state: string } | { ok: false; message: string }
> {
  const creds = credentials();
  if (!creds) {
    return {
      ok: false,
      message:
        "Identifiants absents. Ajoute WITHINGS_CLIENT_ID, WITHINGS_CLIENT_SECRET et " +
        "WITHINGS_REDIRECT_URI à .env.local, puis relance le serveur de dev.",
    };
  }

  const state = crypto.randomUUID();
  return { ok: true, url: authorizeUrl(creds, state), state };
}

export async function completeAuthorization(pasted: string): Promise<WithingsActionResult> {
  const code = extractCode(pasted);
  if (!code) {
    return {
      ok: false,
      message:
        "Aucun code trouvé dans ce collage. Colle l'URL complète de la page où Withings " +
        "t'a redirigé — celle qui contient « ?code=… ».",
    };
  }

  try {
    const { userId } = await connect(code);
    revalidatePath("/importer");
    return { ok: true, message: `Connecté au compte Withings ${userId}.` };
  } catch (e) {
    return { ok: false, message: describe(e) };
  }
}

export async function syncNow(): Promise<WithingsActionResult> {
  try {
    const today = new Date().toLocaleDateString("en-CA");
    const result = await sync(today);
    for (const path of ["/", "/corps", "/sante", "/liens", "/importer"]) {
      revalidatePath(path);
    }
    return {
      ok: true,
      message: `${result.written} valeurs sur ${result.days} journées.`,
      sync: result,
    };
  } catch (e) {
    return { ok: false, message: describe(e) };
  }
}

export async function disconnectWithings(): Promise<WithingsActionResult> {
  try {
    await disconnect();
    revalidatePath("/importer");
    return {
      ok: true,
      message:
        "Connexion supprimée. Les mesures déjà importées restent en base — " +
        "se déconnecter n'efface pas l'historique.",
    };
  } catch (e) {
    return { ok: false, message: describe(e) };
  }
}

/**
 * Le message d'erreur porté jusqu'à l'écran.
 *
 * Un « échec » sans motif ferait perdre une heure : les statuts de Withings
 * sont déjà traduits par le client, on ne les réécrase pas.
 */
function describe(e: unknown): string {
  if (e instanceof Error) return e.message;
  return String(e);
}
