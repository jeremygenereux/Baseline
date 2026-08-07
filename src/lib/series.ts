/**
 * BASELINE — statistiques d'une série quotidienne (v0.2)
 *
 * De quoi résumer honnêtement une mesure : sa dernière valeur, ses moyennes
 * glissantes, et si elle bouge. Rien ici ne juge — juger est le travail des
 * moteurs du §4, qui ne s'appliquent qu'aux mesures du protocole.
 *
 * Fonctions pures, testées.
 */

export interface DayValue {
  day: string;
  value: number;
}

export function daysBetween(from: string, to: string): number {
  return Math.round(
    (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000,
  );
}

/** Les `days` derniers jours en comptant `today`. */
export function windowOf(series: DayValue[], today: string, days: number): DayValue[] {
  return series.filter((p) => {
    const age = daysBetween(p.day, today);
    return age >= 0 && age < days;
  });
}

export function mean(values: number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((a, v) => a + v, 0) / values.length;
}

export type Direction = "hausse" | "baisse" | "stable";

export interface SeriesSummary {
  latest: DayValue | null;
  mean7: number | null;
  mean28: number | null;
  /**
   * Écart relatif entre la moyenne 7 j et la moyenne 28 j, en pourcentage.
   * `null` pour une mesure centrée sur zéro, où la notion n'a pas de sens.
   */
  deltaPct: number | null;
  /** Écart absolu entre les deux moyennes, dans l'unité de la mesure. */
  deltaAbs: number | null;
  direction: Direction;
  /** Jours effectivement couverts sur les 28 derniers. */
  coverage28: number;
  min: number | null;
  max: number | null;
  days: number;
}

/**
 * Seuil de mouvement.
 *
 * En deçà de 2 %, l'écart entre une moyenne 7 j et une moyenne 28 j relève du
 * bruit de mesure. Annoncer une tendance à 0,4 % reviendrait à inventer un
 * signal — le défaut le plus commun de ce genre de tableau de bord.
 */
export const MOVEMENT_THRESHOLD_PCT = 2;

/**
 * Certaines mesures ne sont pas des quantités mais des écarts à un repère —
 * la température au poignet d'Apple oscille autour de zéro. Une variation
 * relative y est absurde : passer de 0,09 à 0,28 °C n'est pas « +213 % », c'est
 * dix-neuf centièmes de degré. Pour celles-là, on rapporte le mouvement à
 * l'amplitude de la série plutôt qu'à sa moyenne.
 */
export function summarize(
  series: DayValue[],
  today: string,
  options: { centered?: boolean } = {},
): SeriesSummary {
  const sorted = [...series].sort((a, b) => a.day.localeCompare(b.day));
  const values = sorted.map((p) => p.value);

  const w7 = windowOf(sorted, today, 7).map((p) => p.value);
  const w28 = windowOf(sorted, today, 28).map((p) => p.value);
  const mean7 = mean(w7);
  const mean28 = mean(w28);

  const min = values.length ? Math.min(...values) : null;
  const max = values.length ? Math.max(...values) : null;
  const deltaAbs = mean7 != null && mean28 != null ? mean7 - mean28 : null;

  const reference = options.centered
    ? min != null && max != null && max !== min
      ? max - min
      : null
    : mean28 != null && mean28 !== 0
      ? Math.abs(mean28)
      : null;

  const movementPct =
    deltaAbs != null && reference != null ? (deltaAbs / reference) * 100 : null;

  const direction: Direction =
    movementPct == null || Math.abs(movementPct) < MOVEMENT_THRESHOLD_PCT
      ? "stable"
      : movementPct > 0
        ? "hausse"
        : "baisse";

  return {
    latest: sorted[sorted.length - 1] ?? null,
    mean7,
    mean28,
    // Une mesure centrée n'a pas de variation relative à montrer.
    deltaPct: options.centered ? null : movementPct,
    deltaAbs,
    direction,
    coverage28: w28.length,
    min,
    max,
    days: sorted.length,
  };
}

/**
 * Régularité du coucher : écart-type des heures de coucher, en minutes.
 *
 * Les heures se replient autour de minuit — se coucher à 23 h 50 puis à
 * 0 h 10, c'est vingt minutes d'écart, pas vingt-trois heures et quarante.
 * Une moyenne naïve donnerait 12 h et un écart-type absurde.
 */
export function bedtimeRegularityMin(hours: number[]): number | null {
  if (hours.length < 2) return null;

  // On ramène tout sur un axe continu centré sur la soirée : les heures de
  // l'après-midi restent positives, celles d'après minuit deviennent > 24.
  const unwrapped = hours.map((h) => (h < 12 ? h + 24 : h));
  const m = unwrapped.reduce((a, v) => a + v, 0) / unwrapped.length;
  const variance =
    unwrapped.reduce((a, v) => a + (v - m) ** 2, 0) / (unwrapped.length - 1);
  return Math.sqrt(variance) * 60;
}

export function meanBedtimeHour(hours: number[]): number | null {
  if (hours.length === 0) return null;
  const unwrapped = hours.map((h) => (h < 12 ? h + 24 : h));
  const m = unwrapped.reduce((a, v) => a + v, 0) / unwrapped.length;
  return m >= 24 ? m - 24 : m;
}

/** `23.5` devient `23 h 30`. */
export function formatHour(hour: number | null): string {
  if (hour == null) return "—";
  const h = Math.floor(hour);
  const m = Math.round((hour - h) * 60);
  const hh = m === 60 ? h + 1 : h;
  const mm = m === 60 ? 0 : m;
  return `${String(hh % 24).padStart(2, "0")} h ${String(mm).padStart(2, "0")}`;
}

/** `450` minutes deviennent `7 h 30`. */
export function formatMinutes(min: number | null): string {
  if (min == null) return "—";
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  return h > 0 ? `${h} h ${String(m).padStart(2, "0")}` : `${m} min`;
}
