/**
 * BASELINE — de l'agrégat quotidien aux lignes écrites en base.
 *
 * L'import n'écrit QUE dans les tables machine : `health_daily`, `sleep_night`
 * et `health_workout`.
 *
 * C'est l'invariant du registre (`lib/metrics/registry.ts`) : les tables de
 * saisie — `vitals_daily`, `nutrition_daily`, `body_scan` — ne sont écrites que
 * par un humain. Un import ne peut plus écraser une saisie parce qu'il n'écrit
 * pas dans cette table, au lieu de devoir se souvenir de ne pas le faire.
 *
 * Séparé de l'écran, parce que cette décision se teste.
 */

import type { AggregateResult, SleepNight, WorkoutSession } from "@/lib/health-import/apple-health";

export interface MetricRow {
  day: string;
  metric: string;
  value: number;
  samples: number;
  sources: string[];
}

export function toMetricRows(result: AggregateResult): MetricRow[] {
  return result.values.map((v) => ({
    day: v.day,
    metric: v.metric,
    value: v.value,
    samples: v.samples,
    sources: v.sources,
  }));
}

export function toSleepRows(result: AggregateResult): SleepNight[] {
  return result.sleep;
}

export function toWorkoutRows(result: AggregateResult): WorkoutSession[] {
  return result.workouts;
}
