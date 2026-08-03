/**
 * BASELINE — décomposition du VO₂max (§4.3)
 *
 * Toujours afficher le VO₂max relatif ET absolu côte à côte. Un changement de
 * poids déplace le ratio sans qu'aucune adaptation physiologique n'ait eu lieu.
 */

import type { AerobicTest } from "@/lib/types";

export interface Vo2maxPoint {
  label: string;
  performedAt: string;
  /** mL/kg/min */
  rel: number;
  /** mL/min */
  abs: number;
  weightKg: number;
}

export interface Vo2maxDecomposition {
  from: Vo2maxPoint;
  to: Vo2maxPoint;
  /** Ce que montre un tracker naïf. */
  relDeltaPct: number;
  /** La réalité physiologique. */
  absDeltaPct: number;
  /** Part du delta relatif imputable au seul poids : Δrel − Δabs. */
  weightEffectPct: number;
  weightDeltaPct: number;
}

/**
 * Ordre de préférence : l'absolu **mesuré** d'abord (un CPET le mesure
 * directement), puis la colonne générée, puis le produit. Recalculer l'absolu
 * d'un CPET depuis son relatif arrondi coûte 3 mL/min — assez pour faire passer
 * la décomposition du §4.3 de −3,6 % à −3,7 %.
 */
export function absoluteFrom(test: AerobicTest): number | null {
  if (test.vo2maxAbsMeasured != null) return test.vo2maxAbsMeasured;
  if (test.vo2maxAbs != null) return test.vo2maxAbs;
  if (test.vo2maxRel == null) return null;
  return Math.round(test.vo2maxRel * test.bodyweightKg);
}

function pct(from: number, to: number): number {
  return ((to - from) / from) * 100;
}

/**
 * `Δ relatif = Δ absolu + effet du poids` — l'identité que la carte affiche,
 * avec l'effet du poids isolé en chiffre.
 */
export function decomposeVo2max(
  from: AerobicTest,
  to: AerobicTest,
  labels: { from: string; to: string } = { from: "Référence", to: "Actuel" },
): Vo2maxDecomposition | null {
  const fromAbs = absoluteFrom(from);
  const toAbs = absoluteFrom(to);
  if (from.vo2maxRel == null || to.vo2maxRel == null) return null;
  if (fromAbs == null || toAbs == null) return null;

  const relDeltaPct = pct(from.vo2maxRel, to.vo2maxRel);
  const absDeltaPct = pct(fromAbs, toAbs);

  return {
    from: {
      label: labels.from,
      performedAt: from.performedAt,
      rel: from.vo2maxRel,
      abs: fromAbs,
      weightKg: from.bodyweightKg,
    },
    to: {
      label: labels.to,
      performedAt: to.performedAt,
      rel: to.vo2maxRel,
      abs: toAbs,
      weightKg: to.bodyweightKg,
    },
    relDeltaPct,
    absDeltaPct,
    weightEffectPct: relDeltaPct - absDeltaPct,
    weightDeltaPct: pct(from.bodyweightKg, to.bodyweightKg),
  };
}
