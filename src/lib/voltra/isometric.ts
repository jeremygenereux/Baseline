/**
 * BASELINE — lecture des essais isométriques du Voltra (§8)
 *
 * `voltra workout list` rend un enregistrement **par set**, avec son type, son
 * pic de force et ses horodatages. Un essai isométrique du test guidé est donc
 * le dernier set de type « Isometric » commencé depuis l'ouverture du panneau.
 *
 * Deux pièges que ce module encaisse à la place de l'écran :
 *
 * - **Le CLI parle en livres-force** (`maxPullForceLbs`), le formulaire en
 *   newtons. La conversion est exacte, pas approximative : 1 lbf = 4,448 N —
 *   arrondir à 4,45 déplacerait un IMTP de 1 200 N d'environ 4 N.
 * - **La liste mélange tous les types** : un set d'haltères fait pendant
 *   l'échauffement ne doit jamais devenir un « essai » isométrique.
 *
 * Fonctions pures, testées sur la sortie réelle du CLI 0.2.10.
 */

/** 1 livre-force en newtons (définition exacte : 0,45359237 kg × g₀). */
export const LBF_TO_N = 4.4482216153;

/** Un enregistrement de `workout list`, réduit à ce qu'on lit. */
export interface VoltraWorkout {
  id?: number;
  workoutTypeName?: string;
  maxPullForceLbs?: number;
  durationSec?: number;
  repCount?: number;
  startTime?: string;
  endTime?: string;
  [key: string]: unknown;
}

export interface IsometricAttempt {
  id: number | null;
  /** Début de l'essai, tel que rendu par le CLI (heure locale, sans fuseau). */
  startedAt: string;
  peakForceLbs: number;
  /** Converti, arrondi au newton — la précision du capteur ne va pas plus loin. */
  peakForceN: number;
  durationSec: number | null;
}

/**
 * Les essais isométriques commencés depuis `sinceIso`, du plus ancien au plus
 * récent. `sinceIso` se compare en texte : le CLI rend des horodatages ISO
 * locaux (`2026-08-01T23:19:01`), et l'ordre lexicographique est l'ordre
 * chronologique tant qu'on compare deux valeurs du même format.
 */
export function isometricAttemptsSince(
  workouts: unknown,
  sinceIso: string,
): IsometricAttempt[] {
  if (!Array.isArray(workouts)) return [];

  return (workouts as VoltraWorkout[])
    .filter(
      (w) =>
        w.workoutTypeName === "Isometric" &&
        typeof w.maxPullForceLbs === "number" &&
        Number.isFinite(w.maxPullForceLbs) &&
        typeof w.startTime === "string" &&
        w.startTime >= sinceIso,
    )
    .sort((a, b) => (a.startTime! < b.startTime! ? -1 : 1))
    .map((w) => ({
      id: typeof w.id === "number" ? w.id : null,
      startedAt: w.startTime!,
      peakForceLbs: w.maxPullForceLbs!,
      peakForceN: Math.round(w.maxPullForceLbs! * LBF_TO_N),
      durationSec:
        typeof w.durationSec === "number" && Number.isFinite(w.durationSec)
          ? w.durationSec
          : null,
    }));
}

/** La liste vit sous `list` dans la sortie du CLI ; on tolère un tableau nu. */
export function unwrapWorkoutList(data: unknown): unknown {
  if (Array.isArray(data)) return data;
  if (data && typeof data === "object" && Array.isArray((data as { list?: unknown }).list)) {
    return (data as { list: unknown }).list;
  }
  return [];
}
