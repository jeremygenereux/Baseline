/**
 * BASELINE — Indice de préparation hockey, HRI 0-100 (§4.1)
 *
 * Règle cardinale : toute composante alimentée par une mesure invalide ou
 * périmée de plus de 21 jours est neutralisée, et le HRI affiche
 * `— (données insuffisantes)` plutôt qu'un chiffre faux.
 * **Ne jamais afficher un score composite dont une composante est manquante.**
 */

import type { IsoDate } from "@/lib/types";
import { fr } from "@/lib/rules/validity";

export const HRI = {
  STALE_AFTER_DAYS: 21,
  /** Cible pré-saison du §4.1, en mL/kg/min. */
  AEROBIC_TARGET_REL: 45,
  WEIGHTS: {
    groin: 30,
    neuro: 25,
    strength: 15,
    aerobic: 15,
    recovery: 15,
  },
} as const;

export type HriComponentKey = keyof typeof HRI.WEIGHTS;
export type HriComponentStatus = "ok" | "missing" | "invalid" | "stale";

export interface HriComponent {
  key: HriComponentKey;
  label: string;
  weight: number;
  /** null si neutralisée — la composante ne contribue alors à aucun score. */
  score: number | null;
  status: HriComponentStatus;
  /** Ratio sous-jacent, pour la ligne de décomposition (§6.1). */
  ratio: number | null;
  detail: string;
}

export type HriBand = "Prêt" | "En construction" | "Attention" | "Non prêt";

export interface HriResult {
  /** null dès qu'une composante est neutralisée. */
  score: number | null;
  band: HriBand | null;
  /** Ce que l'écran affiche à la place du chiffre. */
  display: string;
  components: HriComponent[];
  neutralized: HriComponentKey[];
}

/** Une mesure alimentant une composante. */
export interface Measurement {
  /** Date civile de la mesure. */
  measuredOn: IsoDate | null;
  /** Verdict du moteur de validité (§5). */
  isValid: boolean;
}

export interface HriInputs {
  today: IsoDate;
  groin: Measurement & {
    /** Ratio ADD/ABD par jambe. La composante utilise la moyenne des deux. */
    ratioLeft: number | null;
    ratioRight: number | null;
  };
  neuro: Measurement & {
    currentCm: number | null;
    /** Max glissant 28 j. */
    max28dCm: number | null;
  };
  strength: Measurement & {
    currentPeakN: number | null;
    /** Moyenne glissante 28 j. */
    mean28dN: number | null;
  };
  aerobic: Measurement & {
    vo2maxRel: number | null;
  };
  recovery: Measurement & {
    hrv7: number | null;
    hrv28: number | null;
    rhrToday: number | null;
    rhrBaseline: number | null;
  };
}

// ─────────────────────────────────────────────────────────────
// Utilitaires
// ─────────────────────────────────────────────────────────────

export function daysBetween(from: IsoDate, to: IsoDate): number {
  const a = Date.UTC(
    Number(from.slice(0, 4)),
    Number(from.slice(5, 7)) - 1,
    Number(from.slice(8, 10)),
  );
  const b = Date.UTC(
    Number(to.slice(0, 4)),
    Number(to.slice(5, 7)) - 1,
    Number(to.slice(8, 10)),
  );
  return Math.round((b - a) / 86_400_000);
}

/** Interpolation linéaire bornée de `outLo`→`outHi` sur `[inLo, inHi]`. */
export function lerpClamped(
  x: number,
  inLo: number,
  inHi: number,
  outLo: number,
  outHi: number,
): number {
  if (inHi === inLo) return outHi;
  const t = (x - inLo) / (inHi - inLo);
  const clamped = Math.min(1, Math.max(0, t));
  return outLo + clamped * (outHi - outLo);
}

function gate(
  m: Measurement,
  today: IsoDate,
  hasValues: boolean,
): HriComponentStatus {
  if (!hasValues || m.measuredOn == null) return "missing";
  if (!m.isValid) return "invalid";
  if (daysBetween(m.measuredOn, today) > HRI.STALE_AFTER_DAYS) return "stale";
  return "ok";
}

// ─────────────────────────────────────────────────────────────
// Barèmes des composantes
// ─────────────────────────────────────────────────────────────

/**
 * Risque adducteurs (30 pts) — ratio ADD/ABD, moyenne des deux jambes.
 * ≥0,95 → 30 · 0,80-0,95 → interpolation 15→30 · <0,80 → 0 (+ alerte rouge).
 */
export function scoreGroin(ratio: number): number {
  if (ratio >= 0.95) return 30;
  if (ratio < 0.8) return 0;
  return lerpClamped(ratio, 0.8, 0.95, 15, 30);
}

/**
 * Neuromusculaire (25 pts) — CMJ actuel ÷ max glissant 28 j.
 * ≥1,00 → 25 · 0,95-1,00 → interpolation 15→25 · <0,95 → interpolation 0→15.
 *
 * La spec ne fixe pas le plancher de la dernière bande ; on le pose à 0,85,
 * soit la même largeur de bande (10 points de ratio) que celle du dessus.
 */
export const NEURO_FLOOR_RATIO = 0.85;

export function scoreNeuro(ratio: number): number {
  if (ratio >= 1) return 25;
  if (ratio >= 0.95) return lerpClamped(ratio, 0.95, 1, 15, 25);
  return lerpClamped(ratio, NEURO_FLOOR_RATIO, 0.95, 0, 15);
}

/** Force max (15 pts) — pic IMTP ÷ moyenne glissante 28 j, mêmes paliers. */
export function scoreStrength(ratio: number): number {
  return (scoreNeuro(ratio) / 25) * 15;
}

/** Aérobie (15 pts) — VO₂max relatif ÷ 45 mL/kg/min, plafonné à 15. */
export function scoreAerobic(vo2maxRel: number): number {
  return Math.min(15, Math.max(0, (vo2maxRel / HRI.AEROBIC_TARGET_REL) * 15));
}

/**
 * Récupération (15 pts) — (VFC moy. 7 j ÷ VFC moy. 28 j) × 10,
 * plus 5 pts si FC repos ≤ baseline + 2.
 */
export function scoreRecovery(
  hrv7: number,
  hrv28: number,
  rhrToday: number,
  rhrBaseline: number,
): number {
  const hrvPart = (hrv7 / hrv28) * 10;
  const rhrPart = rhrToday <= rhrBaseline + 2 ? 5 : 0;
  return Math.min(15, Math.max(0, hrvPart + rhrPart));
}

// ─────────────────────────────────────────────────────────────
// Assemblage
// ─────────────────────────────────────────────────────────────

export function bandFor(score: number): HriBand {
  if (score >= 85) return "Prêt";
  if (score >= 70) return "En construction";
  if (score >= 55) return "Attention";
  return "Non prêt";
}

const STATUS_DETAIL: Record<Exclude<HriComponentStatus, "ok">, string> = {
  missing: "non mesuré",
  invalid: "dernière mesure invalide",
  stale: `mesure périmée (> ${HRI.STALE_AFTER_DAYS} j)`,
};

export function computeHri(input: HriInputs): HriResult {
  const { today } = input;
  const components: HriComponent[] = [];

  // 1 — Risque adducteurs
  {
    const { ratioLeft, ratioRight } = input.groin;
    const has = ratioLeft != null && ratioRight != null;
    const status = gate(input.groin, today, has);
    const ratio = has ? (ratioLeft! + ratioRight!) / 2 : null;
    components.push({
      key: "groin",
      label: "adduct.",
      weight: HRI.WEIGHTS.groin,
      ratio,
      status,
      score: status === "ok" ? scoreGroin(ratio!) : null,
      detail: status === "ok" ? `ratio ADD/ABD ${fr(ratio!, 2)}` : STATUS_DETAIL[status],
    });
  }

  // 2 — Neuromusculaire
  {
    const { currentCm, max28dCm } = input.neuro;
    const has = currentCm != null && max28dCm != null && max28dCm > 0;
    const status = gate(input.neuro, today, has);
    const ratio = has ? currentCm! / max28dCm! : null;
    components.push({
      key: "neuro",
      label: "neuro",
      weight: HRI.WEIGHTS.neuro,
      ratio,
      status,
      score: status === "ok" ? scoreNeuro(ratio!) : null,
      detail:
        status === "ok"
          ? `CMJ ${fr(currentCm!, 1)} cm ÷ max 28 j ${fr(max28dCm!, 1)} cm`
          : STATUS_DETAIL[status],
    });
  }

  // 3 — Force max
  {
    const { currentPeakN, mean28dN } = input.strength;
    const has = currentPeakN != null && mean28dN != null && mean28dN > 0;
    const status = gate(input.strength, today, has);
    const ratio = has ? currentPeakN! / mean28dN! : null;
    components.push({
      key: "strength",
      label: "force",
      weight: HRI.WEIGHTS.strength,
      ratio,
      status,
      score: status === "ok" ? scoreStrength(ratio!) : null,
      detail:
        status === "ok"
          ? `IMTP ${Math.round(currentPeakN!)} N ÷ moy. 28 j ${Math.round(mean28dN!)} N`
          : STATUS_DETAIL[status],
    });
  }

  // 4 — Aérobie
  {
    const { vo2maxRel } = input.aerobic;
    const has = vo2maxRel != null;
    const status = gate(input.aerobic, today, has);
    components.push({
      key: "aerobic",
      label: "aérobie",
      weight: HRI.WEIGHTS.aerobic,
      ratio: has ? vo2maxRel! / HRI.AEROBIC_TARGET_REL : null,
      status,
      score: status === "ok" ? scoreAerobic(vo2maxRel!) : null,
      detail:
        status === "ok"
          ? `${fr(vo2maxRel!, 1)} ÷ ${HRI.AEROBIC_TARGET_REL} mL/kg/min`
          : STATUS_DETAIL[status],
    });
  }

  // 5 — Récupération
  {
    const { hrv7, hrv28, rhrToday, rhrBaseline } = input.recovery;
    const has =
      hrv7 != null &&
      hrv28 != null &&
      hrv28 > 0 &&
      rhrToday != null &&
      rhrBaseline != null;
    const status = gate(input.recovery, today, has);
    components.push({
      key: "recovery",
      label: "récup",
      weight: HRI.WEIGHTS.recovery,
      ratio: has ? hrv7! / hrv28! : null,
      status,
      score:
        status === "ok"
          ? scoreRecovery(hrv7!, hrv28!, rhrToday!, rhrBaseline!)
          : null,
      detail:
        status === "ok"
          ? `VFC 7 j ${fr(hrv7!, 1)} ÷ 28 j ${fr(hrv28!, 1)} ms`
          : STATUS_DETAIL[status],
    });
  }

  const neutralized = components
    .filter((c) => c.score == null)
    .map((c) => c.key);

  if (neutralized.length > 0) {
    return {
      score: null,
      band: null,
      display: "— (données insuffisantes)",
      components,
      neutralized,
    };
  }

  const score = Math.round(
    components.reduce((acc, c) => acc + (c.score ?? 0), 0),
  );
  return {
    score,
    band: bandFor(score),
    display: String(score),
    components,
    neutralized,
  };
}
