/**
 * BASELINE — reconstruction de courbe force-temps (§6.3)
 *
 * Le Voltra ne rend que quatre scalaires par essai : pic, RFD 100 ms,
 * temps au pic, impulsion 100 ms. Aucun échantillon brut n'est stocké.
 *
 * Deux de ces scalaires suffisent pourtant à **déterminer** les 100 premières
 * millisecondes, sans rien supposer :
 *
 *   impulsion = aire sous la courbe sur [0, 0,1] = (F₀ + F₁)/2 × 0,1
 *   RFD       = (F₁ − F₀) / 0,1
 *
 * D'où F₀ et F₁ exactement. Ce segment est **dérivé de la mesure**.
 *
 * Au-delà de 100 ms, seul le couple (pic, temps au pic) est connu : la forme
 * de la montée est une interpolation, donc une hypothèse. Le tracé la
 * distingue visuellement — l'app ne présente jamais du reconstruit comme du
 * mesuré.
 */

import type { IsometricTest } from "@/lib/types";

/** Fenêtre sur laquelle RFD et impulsion sont définis, en secondes. */
export const ONSET_WINDOW_S = 0.1;

export interface CurvePoint {
  t: number;
  force: number;
}

export interface ForceCurve {
  /** [0, 0,1 s] — déterminé par l'impulsion et la RFD. */
  measured: CurvePoint[];
  /** ]0,1 s, temps au pic] — interpolé, à afficher en pointillé. */
  interpolated: CurvePoint[];
  /** Force à t = 0. Une valeur élevée trahit de la pré-tension. */
  preTensionN: number;
  peakN: number;
  timeToPeakS: number;
}

/**
 * Rend `null` quand les scalaires nécessaires manquent : mieux vaut ne rien
 * tracer qu'inventer une courbe.
 */
export function reconstructForceCurve(test: IsometricTest): ForceCurve | null {
  const { peakForceN, timeToPeakS, impulse100ms, rfd100ms } = test;
  if (timeToPeakS == null || timeToPeakS <= ONSET_WINDOW_S) return null;
  if (impulse100ms == null || rfd100ms == null) return null;

  // (F₀ + F₁)/2 × 0,1 = impulsion  et  F₁ − F₀ = RFD × 0,1
  const meanOnset = impulse100ms / ONSET_WINDOW_S;
  const rise = rfd100ms * ONSET_WINDOW_S;
  const f0 = Math.max(0, meanOnset - rise / 2);
  const f1 = f0 + rise;

  const measured: CurvePoint[] = [];
  const ONSET_STEPS = 10;
  for (let i = 0; i <= ONSET_STEPS; i++) {
    const t = (i / ONSET_STEPS) * ONSET_WINDOW_S;
    measured.push({ t, force: f0 + (f1 - f0) * (i / ONSET_STEPS) });
  }

  // De 100 ms au pic : montée lissée, purement indicative.
  const interpolated: CurvePoint[] = [];
  const STEPS = 40;
  for (let i = 0; i <= STEPS; i++) {
    const t = ONSET_WINDOW_S + ((timeToPeakS - ONSET_WINDOW_S) * i) / STEPS;
    const progress = i / STEPS;
    const eased = 1 - Math.pow(1 - progress, 1.6);
    interpolated.push({ t, force: f1 + (peakForceN - f1) * eased });
  }

  return {
    measured,
    interpolated,
    preTensionN: f0,
    peakN: peakForceN,
    timeToPeakS,
  };
}
