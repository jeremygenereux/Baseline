/**
 * BASELINE — liste blanche du pont CLI Voltra (§8).
 *
 * La route `/api/voltra/run` exécute un binaire local. Elle n'est jamais
 * déployée, mais elle reste la surface la plus dangereuse de l'app : ce module
 * décide seul ce qui a le droit d'être exécuté, et il est testé à part.
 *
 * Principes :
 *   1. Seules les sous-commandes listées passent. Tout le reste est refusé.
 *   2. Les arguments sont passés en tableau à `execFile` — jamais interpolés
 *      dans une chaîne, jamais évalués par un shell.
 *   3. Chaque argument doit franchir un jeu de caractères conservateur : même
 *      sans shell, un argument exotique n'a aucune raison d'exister ici.
 */

/** §8 — « liste blanche stricte des sous-commandes autorisées ». */
export const ALLOWED_SUBCOMMANDS = [
  "scan",
  "connect",
  "status",
  "workout",
  "set-weight",
  "load",
  "unload",
] as const;

export type AllowedSubcommand = (typeof ALLOWED_SUBCOMMANDS)[number];

/** Sous-commandes de `voltra workout` que le MVP utilise. */
export const ALLOWED_WORKOUT_ACTIONS = ["list", "aggregate-sets", "show"] as const;

const MAX_ARGS = 12;
const MAX_ARG_LENGTH = 64;

/**
 * Lettres, chiffres, et la ponctuation qu'exigent les valeurs réelles :
 * tirets des drapeaux, deux-points et `+` des horodatages ISO, point des
 * décimales, deux-points des adresses MAC.
 */
const SAFE_ARG = /^[A-Za-z0-9:.+_-]+$/;

export type AllowlistResult =
  | { ok: true; args: string[] }
  | { ok: false; reason: string };

export function checkVoltraArgs(input: unknown): AllowlistResult {
  if (!Array.isArray(input) || input.length === 0) {
    return { ok: false, reason: "Aucune commande fournie." };
  }
  if (input.length > MAX_ARGS) {
    return { ok: false, reason: `Trop d'arguments (${input.length} > ${MAX_ARGS}).` };
  }
  if (!input.every((a) => typeof a === "string")) {
    return { ok: false, reason: "Les arguments doivent être des chaînes." };
  }

  const args = input as string[];
  const [subcommand, ...rest] = args;

  if (!(ALLOWED_SUBCOMMANDS as readonly string[]).includes(subcommand)) {
    return {
      ok: false,
      reason:
        `Sous-commande « ${subcommand} » non autorisée. ` +
        `Permises : ${ALLOWED_SUBCOMMANDS.join(", ")}.`,
    };
  }

  for (const arg of args) {
    if (arg.length === 0) return { ok: false, reason: "Argument vide." };
    if (arg.length > MAX_ARG_LENGTH) {
      return { ok: false, reason: `Argument trop long : « ${arg.slice(0, 20)}… »` };
    }
    if (!SAFE_ARG.test(arg)) {
      return { ok: false, reason: `Argument refusé : « ${arg} »` };
    }
  }

  // `workout` est la seule sous-commande à second niveau utilisée ici.
  if (subcommand === "workout") {
    const action = rest[0];
    if (!action || !(ALLOWED_WORKOUT_ACTIONS as readonly string[]).includes(action)) {
      return {
        ok: false,
        reason:
          `Action « ${action ?? "(aucune)"} » non autorisée pour workout. ` +
          `Permises : ${ALLOWED_WORKOUT_ACTIONS.join(", ")}.`,
      };
    }
  }

  return { ok: true, args };
}

/** Commandes que l'app émet elle-même (§8). */
export const VOLTRA_COMMANDS = {
  status: ["status", "--json"],
  scan: ["scan", "--json"],
  workoutList: ["workout", "list", "--json", "--page-size", "20"],
  aggregateSets: (startIso: string, endIso: string) => [
    "workout",
    "aggregate-sets",
    "--start",
    startIso,
    "--end",
    endIso,
    "--json",
  ],
} as const;
