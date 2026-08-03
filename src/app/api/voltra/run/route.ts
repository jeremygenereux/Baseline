import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";

import { checkVoltraArgs } from "@/lib/voltra/allowlist";

/**
 * §8 — Pont CLI Voltra. **Route locale uniquement, jamais déployée.**
 *
 * POST { args: string[] } → { ok: boolean, data?: unknown, error?: string }
 *
 * Le CLI a été installé via `curl | bash` et dépose des fichiers de skill dans
 * les répertoires de configuration d'agents IA. Raison de plus pour empiler
 * les garde-fous : drapeau d'environnement, refus si déployé, refus si la
 * requête ne vient pas de la machine locale, et liste blanche stricte.
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const run = promisify(execFile);
const TIMEOUT_MS = 15_000;

/** Le binaire n'est pas toujours dans le PATH du process Next. */
function resolveBinary(): string {
  const installed = join(homedir(), ".voltra", "bin", "voltra");
  return existsSync(installed) ? installed : "voltra";
}

function refuse(error: string, status: number) {
  return Response.json({ ok: false, error }, { status });
}

/** Le déploiement d'un exécuteur de commandes n'a aucun sens : on le bloque. */
function deploymentGuard(): string | null {
  if (process.env.VERCEL || process.env.NETLIFY) {
    return "Le pont Voltra ne s'exécute jamais sur un hébergeur.";
  }
  if (process.env.VOLTRA_BRIDGE_ENABLED !== "1") {
    return "Pont Voltra désactivé. Mettre VOLTRA_BRIDGE_ENABLED=1 en local.";
  }
  return null;
}

/** Seule la machine qui fait tourner le serveur peut appeler cette route. */
function isLocalRequest(request: Request): boolean {
  const host = (request.headers.get("host") ?? "").split(":")[0].toLowerCase();
  return (
    host === "localhost" ||
    host === "127.0.0.1" ||
    host === "[::1]" ||
    host === "::1" ||
    host.endsWith(".localhost")
  );
}

export async function POST(request: Request) {
  const blocked = deploymentGuard();
  if (blocked) return refuse(blocked, 403);
  if (!isLocalRequest(request)) {
    return refuse("Le pont Voltra n'accepte que les requêtes locales.", 403);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return refuse("Corps de requête illisible.", 400);
  }

  const args = (body as { args?: unknown } | null)?.args;
  const checked = checkVoltraArgs(args);
  if (!checked.ok) return refuse(checked.reason, 400);

  try {
    // `execFile` : pas de shell, arguments passés en tableau (§8).
    const { stdout } = await run(resolveBinary(), checked.args, {
      timeout: TIMEOUT_MS,
      maxBuffer: 4 * 1024 * 1024,
      // Un environnement minimal : le CLI n'a pas besoin du reste, et surtout
      // pas des clés Supabase du process.
      env: {
        ...process.env,
        // Les clés Supabase n'ont rien à faire dans un sous-process.
        NEXT_PUBLIC_SUPABASE_URL: undefined,
        NEXT_PUBLIC_SUPABASE_ANON_KEY: undefined,
        SUPABASE_SERVICE_ROLE_KEY: undefined,
        HOME: homedir(),
      },
    });

    const text = stdout.trim();
    if (text === "") return Response.json({ ok: true, data: null });

    try {
      return Response.json({ ok: true, data: JSON.parse(text) });
    } catch {
      // Certaines commandes ne rendent pas du JSON : on rend le texte tel quel
      // plutôt que de prétendre l'avoir compris.
      return Response.json({ ok: true, data: { raw: text } });
    }
  } catch (error) {
    const err = error as NodeJS.ErrnoException & {
      stdout?: string;
      stderr?: string;
      killed?: boolean;
    };

    // Le CLI sort en code non nul quand aucun appareil n'est connecté, tout en
    // écrivant un JSON exploitable. Ce n'est pas une panne du pont.
    const payload = (err.stdout ?? "").trim();
    if (payload) {
      try {
        return Response.json({ ok: true, data: JSON.parse(payload) });
      } catch {
        /* on retombe sur l'erreur ci-dessous */
      }
    }

    if (err.code === "ENOENT") {
      return refuse(
        "Binaire `voltra` introuvable. Vérifie l'installation et le PATH.",
        500,
      );
    }
    if (err.killed) {
      return refuse(`La commande a dépassé ${TIMEOUT_MS / 1000} s.`, 504);
    }

    return refuse((err.stderr || err.message || "Échec de la commande").trim(), 500);
  }
}
