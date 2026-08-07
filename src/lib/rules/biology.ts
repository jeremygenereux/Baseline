/**
 * BASELINE — lecture d'un bilan biologique (v0.2)
 *
 * Le §7.1 : « chaque ligne porte une valeur, une plage de référence, et un
 * indicateur d'écart — AB (anormal bas), AH (anormal haut), CB/CH (critique).
 * C'est exactement le vocabulaire dont a besoin un système d'alertes. »
 *
 * Ce module calcule cet indicateur, et rien d'autre. Il ne diagnostique pas :
 * il situe une valeur dans une plage, exactement comme le fait le rapport
 * papier.
 *
 * Fonctions pures, testées.
 */

/**
 * Indicateur d'écart du §7.1.
 *
 * Vocabulaire repris tel quel de la légende des rapports du DCML
 * Mauricie-Centre-du-Québec : trois paliers de gravité, chacun décliné en bas
 * et en haut. Le palier « absurde » désigne une valeur physiologiquement
 * impossible — donc une erreur de mesure ou de saisie, pas un état clinique.
 */
export type DeviationFlag = "XB" | "CB" | "AB" | "N" | "AH" | "CH" | "XH";

export const FLAG_LABELS: Record<DeviationFlag, string> = {
  XB: "Absurde bas",
  CB: "Critique bas",
  AB: "Anormal bas",
  N: "Normal",
  AH: "Anormal haut",
  CH: "Critique haut",
  XH: "Absurde haut",
};

/** Un résultat absurde n'est pas un état de santé : c'est une mesure à refaire. */
export function isImplausible(flag: DeviationFlag): boolean {
  return flag === "XB" || flag === "XH";
}

/**
 * Au-delà de la plage, l'écart relatif qui fait passer d'« anormal » à
 * « critique ». 50 % de la largeur de plage — un repère d'affichage, pas un
 * seuil clinique.
 */
const CRITICAL_MARGIN = 0.5;

/**
 * Au-delà, la valeur cesse d'être plausible : quatre largeurs de plage hors
 * bornes, c'est une erreur de saisie ou d'unité, pas une anomalie.
 */
const IMPLAUSIBLE_MARGIN = 4;

export interface Range {
  low: number | null;
  high: number | null;
}

/**
 * Situe une valeur dans une plage.
 *
 * Une plage ouverte d'un côté est fréquente et légitime : le LDL n'a pas de
 * borne basse utile, le HDL pas de borne haute. On ne juge que le côté borné.
 */
export function deviationFlag(value: number, range: Range): DeviationFlag {
  const { low, high } = range;
  if (low == null && high == null) return "N";

  const width =
    low != null && high != null ? high - low : Math.abs(high ?? low ?? 1) || 1;
  const margin = width * CRITICAL_MARGIN;

  const absurd = width * IMPLAUSIBLE_MARGIN;

  if (low != null && value < low) {
    if (value < low - absurd) return "XB";
    return value < low - margin ? "CB" : "AB";
  }
  if (high != null && value > high) {
    if (value > high + absurd) return "XH";
    return value > high + margin ? "CH" : "AH";
  }
  return "N";
}

/** Position dans la plage, de 0 à 1. `null` si la plage n'est pas fermée. */
export function positionInRange(value: number, range: Range): number | null {
  const { low, high } = range;
  if (low == null || high == null || high <= low) return null;
  return Math.max(0, Math.min(1, (value - low) / (high - low)));
}

// ─────────────────────────────────────────────────────────────
// Fraîcheur
// ─────────────────────────────────────────────────────────────

/**
 * Un bilan de six mois pèse plein ; au-delà, il décote.
 *
 * Repris de Bevel, et cohérent avec la règle de péremption du §4.1 : une
 * mesure vieille n'est pas fausse, elle est moins informative. La décote est
 * linéaire jusqu'à deux ans, puis plancher à 10 %.
 */
export const FULL_WEIGHT_DAYS = 183;
export const ZERO_WEIGHT_DAYS = 730;
export const MIN_WEIGHT = 0.1;

export function freshnessWeight(ageDays: number): number {
  if (ageDays <= FULL_WEIGHT_DAYS) return 1;
  if (ageDays >= ZERO_WEIGHT_DAYS) return MIN_WEIGHT;
  const span = ZERO_WEIGHT_DAYS - FULL_WEIGHT_DAYS;
  const decay = (ageDays - FULL_WEIGHT_DAYS) / span;
  return 1 - decay * (1 - MIN_WEIGHT);
}

export function freshnessLabel(ageDays: number): string {
  if (ageDays <= FULL_WEIGHT_DAYS) return "récent";
  if (ageDays >= ZERO_WEIGHT_DAYS) return "périmé";
  return `${Math.round(freshnessWeight(ageDays) * 100)} % de poids`;
}

// ─────────────────────────────────────────────────────────────
// Évaluation d'un résultat
// ─────────────────────────────────────────────────────────────

export interface BiomarkerReading {
  code: string;
  label: string;
  category: string;
  value: number;
  unit: string | null;
  /** Plage du rapport si elle existe, sinon celle du catalogue. */
  range: Range;
  /** Vraie si la plage vient du rapport de laboratoire. */
  rangeFromLab: boolean;
  optimal: Range;
  drawnOn: string;
  ageDays: number;
  labFlag: string | null;
}

export interface EvaluatedReading extends BiomarkerReading {
  flag: DeviationFlag;
  /** Hors de la plage visée en longévité, tout en restant cliniquement normal. */
  outsideOptimal: boolean;
  position: number | null;
  weight: number;
  freshness: string;
  /** Le drapeau du labo diffère du nôtre — à regarder de près. */
  disagreesWithLab: boolean;
}

/** Normalise les drapeaux imprimés par les laboratoires (H, L, HIGH, BAS…). */
export function normalizeLabFlag(raw: string | null): DeviationFlag | null {
  if (!raw) return null;
  const v = raw.trim().toUpperCase();
  if (["H", "HIGH", "HAUT", "AH", "É", "ELEVE", "ÉLEVÉ"].includes(v)) return "AH";
  if (["L", "LOW", "BAS", "AB", "B"].includes(v)) return "AB";
  if (["HH", "CH", "CRIT H"].includes(v)) return "CH";
  if (["LL", "CB", "CRIT L"].includes(v)) return "CB";
  if (["XH", "ABSURDE HAUT"].includes(v)) return "XH";
  if (["XB", "ABSURDE BAS"].includes(v)) return "XB";
  if (["N", "NORMAL", "OK", "-"].includes(v)) return "N";
  return null;
}

export function evaluateReading(reading: BiomarkerReading): EvaluatedReading {
  const flag = deviationFlag(reading.value, reading.range);
  const labFlag = normalizeLabFlag(reading.labFlag);

  const inOptimal =
    (reading.optimal.low == null || reading.value >= reading.optimal.low) &&
    (reading.optimal.high == null || reading.value <= reading.optimal.high);

  return {
    ...reading,
    flag,
    // Une valeur normale mais hors de la plage visée : c'est une nuance, pas
    // une anomalie. Les deux ne se confondent jamais à l'écran.
    outsideOptimal:
      flag === "N" &&
      (reading.optimal.low != null || reading.optimal.high != null) &&
      !inOptimal,
    position: positionInRange(reading.value, reading.range),
    weight: freshnessWeight(reading.ageDays),
    freshness: freshnessLabel(reading.ageDays),
    disagreesWithLab: labFlag != null && labFlag !== flag,
  };
}

/** Les constats à remonter : anomalies d'abord, critiques en tête. */
const FLAG_RANK: Record<DeviationFlag, number> = {
  XH: 0,
  XB: 1,
  CH: 2,
  CB: 3,
  AH: 4,
  AB: 5,
  N: 6,
};

export function sortByConcern(readings: EvaluatedReading[]): EvaluatedReading[] {
  return [...readings].sort((a, b) => {
    const rank = FLAG_RANK[a.flag] - FLAG_RANK[b.flag];
    if (rank !== 0) return rank;
    if (a.outsideOptimal !== b.outsideOptimal) return a.outsideOptimal ? -1 : 1;
    return a.label.localeCompare(b.label, "fr");
  });
}

export function countAbnormal(readings: EvaluatedReading[]): number {
  return readings.filter((r) => r.flag !== "N").length;
}
