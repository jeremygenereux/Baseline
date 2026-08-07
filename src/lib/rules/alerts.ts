/**
 * BASELINE — règles d'alerte (§4.2)
 *
 * 12 règles, fonctions pures. Exécution : à chaque écriture de mesure + un cron
 * quotidien. Chaque règle rend `null` quand elle ne dispose pas de la donnée —
 * une règle silencieuse faute de mesure ne doit jamais devenir un feu vert.
 */

import type { Alert, IsoDate, Severity } from "@/lib/types";
import { fr } from "@/lib/rules/validity";

export const ALERT_THRESHOLDS = {
  GROIN_RATIO_MIN: 0.8,
  KNEE_ASYM_MAX_PCT: 15,
  STRENGTH_DROP_MIN_RATIO: 0.85,
  CMJ_DROP_MIN_RATIO: 0.95,
  RHR_ELEVATED_DELTA: 5,
  RHR_ELEVATED_DAYS: 2,
  HRV_SUPPRESSED_MAX_RATIO: 0.8,
  HRV_REBOUND_MIN_RATIO: 1.5,
  HRV_REBOUND_ILLNESS_WINDOW_DAYS: 7,
  PROTEIN_MIN_G_PER_KG: 1.6,
  SAUNA_CONFLICT_WINDOW_H: 4,
  SPA_MIN_TEMP_C: 39,
} as const;

export interface AlertContext {
  /**
   * Mise en forme d'une masse selon la préférence d'affichage.
   *
   * Le moteur reste en SI et ne connaît aucune préférence : on lui passe la
   * fonction. Sans elle, une alerte parlait en kilogrammes à qui avait choisi
   * les livres — et le couloir s'affichait sans unité du tout.
   */
  formatMass?: (kg: number, withUnit?: boolean) => string;
  today: IsoDate;

  /** Ratio ADD/ABD par jambe, issu de tests isométriques **valides**. */
  groinRatioLeft: number | null;
  groinRatioRight: number | null;

  /** Asymétrie d'extension du genou, en % d'écart entre les jambes. */
  kneeAsymmetryPct: number | null;

  imtpPeakN: number | null;
  imtpMean21dN: number | null;

  cmjCurrentCm: number | null;
  cmjMax28dCm: number | null;

  /** FC repos des N derniers jours, du plus ancien au plus récent. */
  rhrRecent: number[];
  rhrBaseline: number | null;

  hrvToday: number | null;
  hrv7: number | null;
  hrv28: number | null;
  /** Maladie déclarée dans les 7 derniers jours. */
  illnessWithin7d: boolean;

  weight7dKg: number | null;
  weightTargetMinKg: number | null;
  weightTargetMaxKg: number | null;

  protein7dGPerKg: number | null;

  /** Fin de la dernière séance de résistance (ISO 8601), si elle a eu lieu ce jour. */
  lastResistanceEndAt: string | null;
  saunaAt: string | null;
  spaAt: string | null;
  pbmAt: string | null;
  spaTempC: number | null;
}

function alert(
  ruleId: string,
  severity: Severity,
  today: IsoDate,
  title: string,
  body: string,
  metricValue: number | null = null,
  threshold: number | null = null,
  sourceRef: string | null = null,
): Alert {
  return { ruleId, raisedOn: today, severity, title, body, metricValue, threshold, sourceRef };
}

function hoursBetween(fromIso: string, toIso: string): number {
  return (Date.parse(toIso) - Date.parse(fromIso)) / 3_600_000;
}

// ─────────────────────────────────────────────────────────────
// Les 12 règles
// ─────────────────────────────────────────────────────────────

export function ruleGroinRatio(ctx: AlertContext): Alert | null {
  const ratios = [ctx.groinRatioLeft, ctx.groinRatioRight].filter(
    (r): r is number => r != null,
  );
  if (ratios.length === 0) return null;
  const worst = Math.min(...ratios);
  if (worst >= ALERT_THRESHOLDS.GROIN_RATIO_MIN) return null;
  return alert(
    "GROIN_RATIO",
    "red",
    ctx.today,
    "Ratio adducteurs/abducteurs sous le seuil",
    `Ratio adducteurs/abducteurs à ${fr(worst, 2)}. Sous 80 %, le risque de claquage ` +
      `aux adducteurs est ~17× supérieur (Tyler et coll., 2001, Am J Sports Med, ` +
      `joueurs LNH). Ajouter du Copenhagen adduction.`,
    worst,
    ALERT_THRESHOLDS.GROIN_RATIO_MIN,
    "Tyler et coll., 2001, Am J Sports Med",
  );
}

export function ruleKneeAsym(ctx: AlertContext): Alert | null {
  if (ctx.kneeAsymmetryPct == null) return null;
  if (ctx.kneeAsymmetryPct <= ALERT_THRESHOLDS.KNEE_ASYM_MAX_PCT) return null;
  return alert(
    "KNEE_ASYM",
    "amber",
    ctx.today,
    "Asymétrie d'extension du genou",
    `Écart de ${fr(ctx.kneeAsymmetryPct, 1)} % entre les jambes. Vérifier contre la ` +
      `masse musculaire segmentaire avant d'agir.`,
    ctx.kneeAsymmetryPct,
    ALERT_THRESHOLDS.KNEE_ASYM_MAX_PCT,
  );
}

export function ruleStrengthDrop(ctx: AlertContext): Alert | null {
  if (ctx.imtpPeakN == null || ctx.imtpMean21dN == null || ctx.imtpMean21dN <= 0)
    return null;
  const ratio = ctx.imtpPeakN / ctx.imtpMean21dN;
  if (ratio >= ALERT_THRESHOLDS.STRENGTH_DROP_MIN_RATIO) return null;
  const dropPct = (1 - ratio) * 100;
  return alert(
    "STRENGTH_DROP",
    "amber",
    ctx.today,
    "Chute de force",
    `Chute de force de ${fr(dropPct, 1)} %. Décharge recommandée : volume −30 % cette semaine.`,
    dropPct,
    15,
  );
}

export function ruleCmjDrop(ctx: AlertContext): Alert | null {
  if (ctx.cmjCurrentCm == null || ctx.cmjMax28dCm == null || ctx.cmjMax28dCm <= 0)
    return null;
  const ratio = ctx.cmjCurrentCm / ctx.cmjMax28dCm;
  if (ratio >= ALERT_THRESHOLDS.CMJ_DROP_MIN_RATIO) return null;
  return alert(
    "CMJ_DROP",
    "amber",
    ctx.today,
    "Fatigue neuromusculaire",
    "Fatigue neuromusculaire. Couper l'intensité du jour.",
    ratio * 100,
    ALERT_THRESHOLDS.CMJ_DROP_MIN_RATIO * 100,
  );
}

export function ruleRhrElevated(ctx: AlertContext): Alert | null {
  if (ctx.rhrBaseline == null) return null;
  const n = ALERT_THRESHOLDS.RHR_ELEVATED_DAYS;
  if (ctx.rhrRecent.length < n) return null;
  const window = ctx.rhrRecent.slice(-n);
  const limit = ctx.rhrBaseline + ALERT_THRESHOLDS.RHR_ELEVATED_DELTA;
  if (!window.every((v) => v > limit)) return null;
  const latest = window[window.length - 1];
  return alert(
    "RHR_ELEVATED",
    "amber",
    ctx.today,
    "FC repos élevée",
    `FC repos à ${fr(latest, 1)}. Aucun test max ni HIIT tant que ce n'est pas revenu ` +
      `au baseline 3 jours de suite.`,
    latest,
    limit,
  );
}

export function ruleHrvSuppressed(ctx: AlertContext): Alert | null {
  if (ctx.hrv7 == null || ctx.hrv28 == null || ctx.hrv28 <= 0) return null;
  const ratio = ctx.hrv7 / ctx.hrv28;
  if (ratio >= ALERT_THRESHOLDS.HRV_SUPPRESSED_MAX_RATIO) return null;
  return alert(
    "HRV_SUPPRESSED",
    "amber",
    ctx.today,
    "VFC supprimée",
    "VFC supprimée. Réduire le volume.",
    ratio * 100,
    ALERT_THRESHOLDS.HRV_SUPPRESSED_MAX_RATIO * 100,
  );
}

export function ruleHrvRebound(ctx: AlertContext): Alert | null {
  if (ctx.hrvToday == null || ctx.hrv28 == null || ctx.hrv28 <= 0) return null;
  if (!ctx.illnessWithin7d) return null;
  const ratio = ctx.hrvToday / ctx.hrv28;
  if (ratio <= ALERT_THRESHOLDS.HRV_REBOUND_MIN_RATIO) return null;
  return alert(
    "HRV_REBOUND",
    "info",
    ctx.today,
    "Pic de VFC post-infection",
    "Pic de VFC isolé post-infection : plus cohérent avec un rebond qu'avec une " +
      "supercompensation. Ne pas traiter comme un feu vert.",
    ratio * 100,
    ALERT_THRESHOLDS.HRV_REBOUND_MIN_RATIO * 100,
  );
}

export function ruleWeightDrift(ctx: AlertContext): Alert | null {
  const { weight7dKg, weightTargetMinKg, weightTargetMaxKg } = ctx;
  if (weight7dKg == null || weightTargetMinKg == null || weightTargetMaxKg == null)
    return null;
  if (weight7dKg >= weightTargetMinKg && weight7dKg <= weightTargetMaxKg) return null;
  const mass =
    ctx.formatMass ??
    ((kg: number, withUnit = true) => `${fr(kg, 1)}${withUnit ? " kg" : ""}`);
  return alert(
    "WEIGHT_DRIFT",
    "info",
    ctx.today,
    "Poids hors couloir cible",
    // L'unité une seule fois, à la fin du couloir : « 73,0 kg – 76,0 kg » se
    // lit moins bien que « 73,0 – 76,0 kg ».
    `Poids à ${mass(weight7dKg)}. Couloir cible : ${mass(weightTargetMinKg, false)} – ` +
      `${mass(weightTargetMaxKg)}.`,
    weight7dKg,
    weight7dKg < weightTargetMinKg ? weightTargetMinKg : weightTargetMaxKg,
  );
}

export function ruleProteinLow(ctx: AlertContext): Alert | null {
  if (ctx.protein7dGPerKg == null) return null;
  if (ctx.protein7dGPerKg >= ALERT_THRESHOLDS.PROTEIN_MIN_G_PER_KG) return null;
  return alert(
    "PROTEIN_LOW",
    "info",
    ctx.today,
    "Apport protéique bas",
    `Protéines à ${fr(ctx.protein7dGPerKg, 2)} g/kg. Plateau des bénéfices à ` +
      `~1,62 g/kg (Morton et coll., 2018).`,
    ctx.protein7dGPerKg,
    ALERT_THRESHOLDS.PROTEIN_MIN_G_PER_KG,
    "Morton et coll., 2018",
  );
}

export function ruleSaunaConflict(ctx: AlertContext): Alert | null {
  if (ctx.lastResistanceEndAt == null || ctx.saunaAt == null) return null;
  const delta = hoursBetween(ctx.lastResistanceEndAt, ctx.saunaAt);
  if (delta < 0 || delta > ALERT_THRESHOLDS.SAUNA_CONFLICT_WINDOW_H) return null;
  return alert(
    "SAUNA_CONFLICT",
    "amber",
    ctx.today,
    "Sauna en fenêtre post-résistance",
    "Chaleur systémique en fenêtre post-résistance. Décaler à ≥4-6 h.",
    delta,
    ALERT_THRESHOLDS.SAUNA_CONFLICT_WINDOW_H,
  );
}

export function rulePbmOrder(ctx: AlertContext): Alert | null {
  if (ctx.pbmAt == null || ctx.spaAt == null) return null;
  if (Date.parse(ctx.pbmAt) <= Date.parse(ctx.spaAt)) return null;
  return alert(
    "PBM_ORDER",
    "info",
    ctx.today,
    "Ordre PBM / spa inversé",
    "Inverser : lumière rouge d'abord, spa ≥45 min après.",
    hoursBetween(ctx.spaAt, ctx.pbmAt),
    0,
  );
}

export function ruleSpaTemp(ctx: AlertContext): Alert | null {
  if (ctx.spaTempC == null) return null;
  if (ctx.spaTempC >= ALERT_THRESHOLDS.SPA_MIN_TEMP_C) return null;
  return alert(
    "SPA_TEMP",
    "info",
    ctx.today,
    "Spa sous le seuil d'efficacité",
    `Spa à ${fr(ctx.spaTempC, 1)} °C, sous le seuil d'efficacité. Cible 40 °C, ` +
      `15-20 min, 1-2 h avant le coucher.`,
    ctx.spaTempC,
    ALERT_THRESHOLDS.SPA_MIN_TEMP_C,
  );
}

export const ALERT_RULES = [
  ruleGroinRatio,
  ruleKneeAsym,
  ruleStrengthDrop,
  ruleCmjDrop,
  ruleRhrElevated,
  ruleHrvSuppressed,
  ruleHrvRebound,
  ruleWeightDrift,
  ruleProteinLow,
  ruleSaunaConflict,
  rulePbmOrder,
  ruleSpaTemp,
] as const;

const SEVERITY_ORDER: Record<Severity, number> = {
  red: 0,
  amber: 1,
  info: 2,
  positive: 3,
};

/** Évalue les 12 règles et rend les alertes actives, les plus graves d'abord. */
export function evaluateAlerts(ctx: AlertContext): Alert[] {
  return ALERT_RULES.map((rule) => rule(ctx))
    .filter((a): a is Alert => a !== null)
    .sort((a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity]);
}
