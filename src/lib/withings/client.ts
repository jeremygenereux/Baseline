import "server-only";

import { sign, unixSeconds } from "@/lib/withings/signature";
import { authorizeUrl, describeStatus, SCOPE } from "@/lib/withings/urls";
import type { MeasureGroup } from "@/lib/withings/measures";

/**
 * BASELINE — client de l'API Withings (v0.2)
 *
 * Toutes les réponses arrivent en HTTP 200, y compris les erreurs : le vrai
 * verdict est dans `status`, où 0 seul veut dire « réussi ». Se fier au code
 * HTTP ferait passer un refus d'authentification pour une absence de données —
 * exactement le silence que le reste de l'app refuse.
 *
 * Le `client_secret` ne quitte jamais la machine : chaque appel d'authen-
 * tification porte une signature HMAC calculée avec lui.
 */

const API = "https://wbsapi.withings.net";

export interface WithingsCredentials {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
}

/**
 * Les identifiants viennent de l'environnement, jamais de la base.
 *
 * Un secret en base serait lisible par toute requête qui la traverse ; dans
 * `.env.local`, il reste sur le disque et hors de git.
 */
export function credentials(): WithingsCredentials | null {
  const clientId = process.env.WITHINGS_CLIENT_ID;
  const clientSecret = process.env.WITHINGS_CLIENT_SECRET;
  const redirectUri = process.env.WITHINGS_REDIRECT_URI;
  if (!clientId || !clientSecret || !redirectUri) return null;
  return { clientId, clientSecret, redirectUri };
}

export class WithingsError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "WithingsError";
  }
}

async function post<T>(path: string, body: Record<string, string>): Promise<T> {
  const response = await fetch(`${API}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(body).toString(),
    cache: "no-store",
  });

  if (!response.ok) {
    throw new WithingsError(-1, `Withings a répondu ${response.status} sur ${path}.`);
  }

  const json = (await response.json()) as { status: number; body?: T; error?: string };

  // Withings rend 200 même sur un refus : le statut applicatif fait foi.
  if (json.status !== 0) {
    throw new WithingsError(json.status, describeStatus(json.status, json.error));
  }

  return json.body as T;
}

/** Un nonce est à usage unique et à durée courte : on en demande un par appel. */
async function getNonce(creds: WithingsCredentials, now: number): Promise<string> {
  const params = {
    action: "getnonce",
    client_id: creds.clientId,
    timestamp: String(unixSeconds(now)),
  };
  const body = await post<{ nonce: string }>("/v2/signature", {
    ...params,
    signature: sign(params, creds.clientSecret),
  });
  return body.nonce;
}

export interface Tokens {
  userId: string;
  accessToken: string;
  refreshToken: string;
  scope: string;
  /** Instant d'expiration, pas une durée — une durée devient fausse en la relisant. */
  expiresAt: Date;
}

interface TokenBody {
  userid: string | number;
  access_token: string;
  refresh_token: string;
  scope: string;
  expires_in: number;
}

function toTokens(body: TokenBody, now: number): Tokens {
  return {
    userId: String(body.userid),
    accessToken: body.access_token,
    refreshToken: body.refresh_token,
    scope: body.scope,
    expiresAt: new Date(now + body.expires_in * 1000),
  };
}

/** Échange le code d'autorisation contre un couple de jetons. */
export async function exchangeCode(
  creds: WithingsCredentials,
  code: string,
  now = Date.now(),
): Promise<Tokens> {
  const nonce = await getNonce(creds, now);
  const signed = { action: "requesttoken", client_id: creds.clientId, nonce };

  const body = await post<TokenBody>("/v2/oauth2", {
    ...signed,
    signature: sign(signed, creds.clientSecret),
    grant_type: "authorization_code",
    code,
    redirect_uri: creds.redirectUri,
  });

  return toTokens(body, now);
}

/**
 * Renouvelle le jeton d'accès.
 *
 * Withings rend un **nouveau** jeton de rafraîchissement à chaque fois : ne pas
 * l'enregistrer condamnerait la connexion au prochain renouvellement.
 */
export async function refreshTokens(
  creds: WithingsCredentials,
  refreshToken: string,
  now = Date.now(),
): Promise<Tokens> {
  const nonce = await getNonce(creds, now);
  const signed = { action: "requesttoken", client_id: creds.clientId, nonce };

  const body = await post<TokenBody>("/v2/oauth2", {
    ...signed,
    signature: sign(signed, creds.clientSecret),
    grant_type: "refresh_token",
    refresh_token: refreshToken,
  });

  return toTokens(body, now);
}

export interface MeasuresPage {
  groups: MeasureGroup[];
  timeZone: string;
  /** Renseigné tant qu'il reste des pages à demander. */
  more: boolean;
  offset: number;
}

/**
 * Une page de mesures.
 *
 * L'API pagine : ignorer `more` tronquerait l'historique en silence, comme le
 * faisait PostgREST avec son plafond de mille lignes.
 */
export async function getMeasures(
  accessToken: string,
  fromDate: string,
  toDate: string,
  offset = 0,
): Promise<MeasuresPage> {
  const body = await post<{
    measuregrps: MeasureGroup[];
    timezone: string;
    more?: number | boolean;
    offset?: number;
  }>("/measure", {
    action: "getmeas",
    access_token: accessToken,
    startdate: String(Math.floor(Date.parse(`${fromDate}T00:00:00Z`) / 1000)),
    enddate: String(Math.floor(Date.parse(`${toDate}T23:59:59Z`) / 1000)),
    ...(offset > 0 ? { offset: String(offset) } : {}),
  });

  return {
    groups: body.measuregrps ?? [],
    timeZone: body.timezone || "UTC",
    more: Boolean(body.more),
    offset: body.offset ?? 0,
  };
}

export { authorizeUrl, SCOPE };
