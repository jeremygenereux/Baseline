/**
 * BASELINE — tenue des objectifs (v0.2)
 *
 * Un couloir cible ne se juge pas sur la valeur du jour mais sur la régularité :
 * « protéines atteintes 19 jours sur 26 mesurés » dit quelque chose qu'aucune
 * valeur instantanée ne dit.
 *
 * Deux dénominateurs, et la distinction n'est pas cosmétique : **les jours
 * mesurés** et **les jours de la fenêtre**. Manquer une saisie n'est pas rater
 * un objectif — et compter les deux ensemble transformerait un oubli de
 * journal en échec nutritionnel.
 *
 * Fonctions pures, testées.
 */

import { daysBetween, type DayValue } from "@/lib/series";

export interface Corridor {
  /** `null` = borne libre de ce côté. */
  min: number | null;
  max: number | null;
}

export interface GoalTracking {
  metric: string;
  label: string;
  unit: string | null;
  corridor: Corridor;
  /** Jours de la fenêtre où une valeur existe. */
  measured: number;
  /** Jours de la fenêtre, mesurés ou non. */
  windowDays: number;
  met: number;
  below: number;
  above: number;
  /** Part des jours mesurés dans le couloir, en pourcentage. */
  ratePct: number | null;
  /** Jours consécutifs dans le couloir, en remontant depuis aujourd'hui. */
  currentStreak: number;
  bestStreak: number;
  /** Dernière valeur connue de la fenêtre. */
  latest: DayValue | null;
  latestState: "dans" | "sous" | "au-dessus" | null;
}

export function stateOf(value: number, corridor: Corridor): "dans" | "sous" | "au-dessus" {
  if (corridor.min != null && value < corridor.min) return "sous";
  if (corridor.max != null && value > corridor.max) return "au-dessus";
  return "dans";
}

/**
 * Une série clairsemée n'a pas de séquence continue au sens des jours.
 *
 * Un jour sans mesure interrompt-il une série ? Non : il ne prouve pas un
 * échec. On enchaîne donc sur les jours *mesurés*, et on compte à part combien
 * de jours n'ont pas été mesurés — c'est cette seconde information qui dit si
 * la première vaut quelque chose.
 */
export function trackGoal(
  metric: string,
  label: string,
  unit: string | null,
  corridor: Corridor,
  series: DayValue[],
  today: string,
  windowDays: number,
): GoalTracking {
  const inWindow = series
    .filter((p) => {
      const age = daysBetween(p.day, today);
      return age >= 0 && age < windowDays;
    })
    .sort((a, b) => a.day.localeCompare(b.day));

  let met = 0;
  let below = 0;
  let above = 0;
  let bestStreak = 0;
  let running = 0;

  for (const point of inWindow) {
    const state = stateOf(point.value, corridor);
    if (state === "dans") {
      met++;
      running++;
      if (running > bestStreak) bestStreak = running;
    } else {
      running = 0;
      if (state === "sous") below++;
      else above++;
    }
  }

  // La série en cours se lit depuis la fin, sur les jours mesurés.
  let currentStreak = 0;
  for (let i = inWindow.length - 1; i >= 0; i--) {
    if (stateOf(inWindow[i].value, corridor) !== "dans") break;
    currentStreak++;
  }

  const latest = inWindow[inWindow.length - 1] ?? null;

  return {
    metric,
    label,
    unit,
    corridor,
    measured: inWindow.length,
    windowDays,
    met,
    below,
    above,
    ratePct: inWindow.length > 0 ? (met / inWindow.length) * 100 : null,
    currentStreak,
    bestStreak,
    latest,
    latestState: latest ? stateOf(latest.value, corridor) : null,
  };
}

/**
 * Phrase de synthèse.
 *
 * Elle nomme toujours le dénominateur : « 19 jours sur 26 mesurés » et non
 * « 73 % », parce que 73 % sur trois jours et 73 % sur quatre-vingt-dix ne se
 * valent pas.
 */
export function trackingSentence(t: GoalTracking): string {
  if (t.measured === 0) {
    return `Aucune mesure sur les ${t.windowDays} derniers jours — l'objectif ne peut pas être suivi.`;
  }
  const missing = t.windowDays - t.measured;
  const gap =
    missing > 0
      ? ` ${missing} jour${missing > 1 ? "s" : ""} sans mesure, non comptés comme des échecs.`
      : "";
  return (
    `Dans le couloir ${t.met} jour${t.met > 1 ? "s" : ""} sur ${t.measured} mesuré` +
    `${t.measured > 1 ? "s" : ""}.${gap}`
  );
}
