/**
 * BASELINE — la cascade : quel chiffre gagne, et d'où il vient (v0.3)
 *
 * Fonctions pures, testées. Le registre déclare l'ordre des sources ; ce module
 * l'applique, jour par jour, et retient la provenance de chaque point.
 *
 * Deux exigences qui ne sont pas décoratives :
 *
 * 1. **Un point sait d'où il vient.** Sans ça, une moyenne 7 j peut additionner
 *    une balance Withings et un agrégat Apple qui diffèrent de 300 g d'écart
 *    systématique, sans que rien ne le signale.
 * 2. **Une fenêtre sait de quoi elle est faite.** Honnête au point et
 *    malhonnête à l'agrégat, ce serait pire que rien : `originBreakdown` rend
 *    la composition, et l'écran l'affiche.
 */

import { ORIGIN_RANK, type Origin } from "@/lib/metrics/registry";
import type { DayValue } from "@/lib/series";

/** Un point tel que la couche données le remonte, avant arbitrage. */
export interface RawPoint {
  day: string;
  value: number;
  /** Origine déclarée par le registre — un plancher, affiné plus bas. */
  origin: Origin;
  /** Rang de la source dans la cascade : 0 est la plus prioritaire. */
  rank: number;
  /** Sources brutes de la ligne, quand la table en porte. */
  sources?: string[];
}

/** Un point arbitré, prêt à afficher. `day` et `value` satisfont `DayValue`. */
export interface ResolvedPoint extends DayValue {
  origin: Origin;
  /** Nom d'appareil retenu, quand il est connu. */
  source: string | null;
}

/**
 * Reconnaissance de la provenance réelle d'une ligne de `health_daily`.
 *
 * La colonne `sources` mélange les appareils : « Withings », « Apple Watch de
 * Jérémy », « Santé » — ce dernier voulant dire saisi à la main *dans*
 * l'app Apple. L'origine déclarée au registre n'est donc qu'un plancher.
 */
export function refineOrigin(declared: Origin, sources?: string[]): Origin {
  if (declared === "manuel" || !sources || sources.length === 0) return declared;
  if (sources.some((s) => /withings/i.test(s))) return "withings";
  return declared;
}

export function preferredDeviceName(sources?: string[]): string | null {
  if (!sources || sources.length === 0) return null;
  const withings = sources.find((s) => /withings/i.test(s));
  if (withings) return withings;
  const watch = sources.find((s) => /watch|montre/i.test(s));
  return watch ?? sources[0];
}

/**
 * Applique la cascade : pour chaque jour, la source la mieux classée gagne.
 *
 * À rang égal — le cas de deux lignes de la même table — la dernière lue
 * l'emporte, ce qui ne se produit pas en pratique puisque toutes les tables
 * sources ont une clé primaire sur le jour.
 */
export function resolveSeries(raw: RawPoint[]): ResolvedPoint[] {
  const best = new Map<string, RawPoint>();

  for (const point of raw) {
    if (!Number.isFinite(point.value)) continue;
    const current = best.get(point.day);
    if (!current || point.rank < current.rank) best.set(point.day, point);
  }

  return [...best.values()]
    .map((p) => ({
      day: p.day,
      value: p.value,
      origin: refineOrigin(p.origin, p.sources),
      source: preferredDeviceName(p.sources),
    }))
    .sort((a, b) => a.day.localeCompare(b.day));
}

export interface OriginShare {
  origin: Origin;
  days: number;
  pct: number;
}

/**
 * De quoi une fenêtre est faite.
 *
 * « Moyenne 7 j — 5 jours Withings, 2 jours saisis » dit quelque chose que
 * « 74,3 kg » ne dit pas.
 */
export function originBreakdown(points: ResolvedPoint[]): OriginShare[] {
  if (points.length === 0) return [];
  const counts = new Map<Origin, number>();
  for (const p of points) counts.set(p.origin, (counts.get(p.origin) ?? 0) + 1);

  return [...counts.entries()]
    .map(([origin, days]) => ({ origin, days, pct: (days / points.length) * 100 }))
    .sort((a, b) => ORIGIN_RANK[a.origin] - ORIGIN_RANK[b.origin]);
}

/** Une phrase, quand plusieurs appareils se partagent la fenêtre. */
export function originSentence(shares: OriginShare[], labels: Record<Origin, string>): string | null {
  if (shares.length <= 1) return null;
  return shares.map((s) => `${s.days} j ${labels[s.origin]}`).join(", ");
}

/**
 * Ramène un instant à son jour civil local.
 *
 * `body_scan.measured_at` est un `timestamptz` alors que `health_daily` porte
 * une `date`. Lire l'un en UTC et l'autre en local ferait basculer une pesée du
 * soir au lendemain d'un seul côté — et la cascade choisirait la mauvaise
 * journée. La normalisation se fait ici, une fois.
 */
export const LOCAL_ZONE = "America/Toronto";

export function civilDayOf(value: string, zone = LOCAL_ZONE): string {
  // Une date nue n'a pas d'heure : la convertir la déplacerait.
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  return new Date(value).toLocaleDateString("en-CA", { timeZone: zone });
}
