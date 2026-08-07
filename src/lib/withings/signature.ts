/**
 * BASELINE — signature des requêtes Withings (v0.2)
 *
 * Withings ne reçoit jamais le `client_secret` : les appels d'authentification
 * portent une signature HMAC-SHA256 calculée avec lui. Le secret ne quitte donc
 * pas la machine, ce qui est exactement ce qu'on veut pour une app locale.
 *
 * La règle, telle que la documentation la décrit : trier les paramètres à
 * signer par nom, joindre leurs **valeurs** par des virgules, puis hacher cette
 * chaîne avec le secret comme clé, en hexadécimal.
 *
 * Deux appels signés :
 *   getnonce      → action, client_id, timestamp
 *   requesttoken  → action, client_id, nonce
 *
 * Fonctions pures, testées.
 */

import { createHmac } from "node:crypto";

/**
 * Construit la chaîne à signer.
 *
 * Le tri par nom de paramètre est ce qui rend la signature reproductible des
 * deux côtés — l'ordre d'écriture dans le code ne doit rien changer.
 */
export function signatureString(params: Record<string, string | number>): string {
  return Object.keys(params)
    .sort()
    .map((key) => String(params[key]))
    .join(",");
}

export function hmacHex(message: string, secret: string): string {
  return createHmac("sha256", secret).update(message, "utf8").digest("hex");
}

export function sign(
  params: Record<string, string | number>,
  clientSecret: string,
): string {
  return hmacHex(signatureString(params), clientSecret);
}

/** Horodatage Unix en secondes, tel que l'attend `getnonce`. */
export function unixSeconds(now: number): number {
  return Math.floor(now / 1000);
}
