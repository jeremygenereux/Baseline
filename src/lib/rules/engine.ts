/**
 * BASELINE — moteur de règles (§4), point d'entrée unique.
 *
 * `lib/rules/` ne dépend ni de React ni de Supabase : l'app appelle
 * `evaluateDay()` à chaque écriture de mesure et depuis le cron quotidien,
 * puis persiste le résultat.
 */

import type { Alert, IsoDate } from "@/lib/types";
import { computeHri, type HriInputs, type HriResult } from "@/lib/rules/hri";
import { evaluateAlerts, type AlertContext } from "@/lib/rules/alerts";

export * from "@/lib/rules/hri";
export * from "@/lib/rules/alerts";
export * from "@/lib/rules/vo2max";
export * from "@/lib/rules/validity";

export interface DayEvaluation {
  today: IsoDate;
  hri: HriResult;
  alerts: Alert[];
}

export function evaluateDay(
  today: IsoDate,
  hriInputs: HriInputs,
  alertContext: AlertContext,
): DayEvaluation {
  return {
    today,
    hri: computeHri(hriInputs),
    alerts: evaluateAlerts(alertContext),
  };
}

// ─────────────────────────────────────────────────────────────
// Agrégations glissantes — les composantes du HRI et plusieurs
// règles s'appuient dessus. Les mesures invalides n'entrent
// jamais dans une moyenne (§5).
// ─────────────────────────────────────────────────────────────

export interface DatedValue {
  measuredOn: IsoDate;
  value: number;
  isValid?: boolean;
}

function withinWindow(d: DatedValue, today: IsoDate, days: number): boolean {
  if (d.isValid === false) return false;
  const delta =
    (Date.parse(`${today}T00:00:00Z`) - Date.parse(`${d.measuredOn}T00:00:00Z`)) /
    86_400_000;
  return delta >= 0 && delta < days;
}

export function rollingMean(
  series: DatedValue[],
  today: IsoDate,
  days: number,
): number | null {
  const kept = series.filter((d) => withinWindow(d, today, days));
  if (kept.length === 0) return null;
  return kept.reduce((a, d) => a + d.value, 0) / kept.length;
}

export function rollingMax(
  series: DatedValue[],
  today: IsoDate,
  days: number,
): number | null {
  const kept = series.filter((d) => withinWindow(d, today, days));
  if (kept.length === 0) return null;
  return Math.max(...kept.map((d) => d.value));
}

/** Écart en % entre deux côtés, rapporté au plus fort. */
export function asymmetryPct(left: number, right: number): number {
  const hi = Math.max(left, right);
  if (hi === 0) return 0;
  return (Math.abs(left - right) / hi) * 100;
}
