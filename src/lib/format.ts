/**
 * Formateurs partagés client et serveur.
 *
 * Volontairement séparé de `lib/data/*`, qui porte `server-only` : un composant
 * client qui a besoin d'un formateur ne doit pas tirer la couche d'accès aux
 * données — et donc la clé `service_role` — dans son bundle.
 */

/** `mm:ss` — le format de lecture d'un temps de glace. */
export function mmss(seconds: number | null): string {
  if (seconds == null) return "—";
  const s = Math.round(seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
