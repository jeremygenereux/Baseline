/**
 * BASELINE — URL d'autorisation et lecture du retour (v0.2)
 *
 * Fonctions pures, séparées du client HTTP pour être testables sans réseau.
 */

export const AUTHORIZE_URL = "https://account.withings.com/oauth2_user/authorize2";

/** Ce qu'on demande : mesures et activité. Pas d'accès au compte lui-même. */
export const SCOPE = "user.metrics,user.activity";

/** URL de consentement — c'est toi qui l'ouvres, et toi seul qui autorises. */
export function authorizeUrl(
  creds: { clientId: string; redirectUri: string },
  state: string,
): string {
  const params = new URLSearchParams({
    response_type: "code",
    client_id: creds.clientId,
    scope: SCOPE,
    redirect_uri: creds.redirectUri,
    state,
  });
  return `${AUTHORIZE_URL}?${params.toString()}`;
}

/**
 * Extrait le code d'un collage.
 *
 * Withings interdit `localhost` comme URL de redirection : la redirection
 * atterrit donc hors de l'app, et le code se récupère dans la barre d'adresse.
 * On accepte l'URL entière autant que le code seul — recoller proprement un
 * paramètre d'URL n'est pas au visiteur de le faire.
 */
export function extractCode(pasted: string): string | null {
  const trimmed = pasted.trim();
  if (!trimmed) return null;

  if (trimmed.includes("?") || trimmed.includes("&") || trimmed.includes("=")) {
    const query = trimmed.slice(trimmed.indexOf("?") + 1);
    const code = new URLSearchParams(query).get("code");
    if (code) return code;
  }

  // Un code seul : pas d'espace, pas de barre oblique.
  return /^[\w-]+$/.test(trimmed) ? trimmed : null;
}

/**
 * Traduction des statuts d'erreur de l'API.
 *
 * Withings répond **HTTP 200 même sur un refus** : le verdict est dans le champ
 * `status` du corps, où 0 seul veut dire « réussi ». Un client qui se fierait au
 * code HTTP prendrait un refus d'authentification pour une absence de données.
 */
const STATUS_HINTS: Record<number, string> = {
  100: "Paramètre manquant ou signature invalide.",
  101: "Jeton absent ou invalide.",
  247: "Utilisateur introuvable — l'autorisation n'a pas abouti.",
  283: "Jeton révoqué. Il faut refaire l'autorisation.",
  293: "Action inconnue de l'API.",
  342: "Signature invalide — le secret ne correspond pas.",
  343: "Nonce absent ou périmé.",
  503: "Identifiant client ou secret invalide — vérifie WITHINGS_CLIENT_ID et WITHINGS_CLIENT_SECRET dans .env.local.",
  601: "Trop de requêtes — attends une minute.",
};

export function describeStatus(status: number, error?: string): string {
  const hint = STATUS_HINTS[status];
  return (
    `Withings a refusé la requête (statut ${status}${error ? ` — ${error}` : ""})` +
    (hint ? `. ${hint}` : ".")
  );
}
