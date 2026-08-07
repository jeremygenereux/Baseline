/**
 * BASELINE — protocole de récupération (v0.2)
 *
 * Les trois règles du §4.2 — `SAUNA_CONFLICT`, `PBM_ORDER`, `SPA_TEMP` — disent
 * ce qui ne va pas *après coup*, sur l'écran Aujourd'hui. Ce module dit la même
 * chose **pendant la saisie**, comme les portes de validité du §5 le font pour
 * un test isométrique.
 *
 * Un constat séparé du moteur d'alertes : ici on juge une soirée, là on juge
 * une journée. Les seuils, eux, sont partagés — un seul endroit où les changer.
 *
 * Fonctions pures, testées.
 */

import { ALERT_THRESHOLDS } from "@/lib/rules/alerts";
import { fr } from "@/lib/rules/validity";

export const RECOVERY_PROTOCOL = {
  /** Fenêtre post-résistance pendant laquelle la chaleur systémique nuit. */
  SAUNA_CONFLICT_WINDOW_H: ALERT_THRESHOLDS.SAUNA_CONFLICT_WINDOW_H,
  /** Décalage recommandé quand le conflit existe. */
  SAUNA_SAFE_DELAY_H: 6,
  SPA_MIN_TEMP_C: ALERT_THRESHOLDS.SPA_MIN_TEMP_C,
  SPA_TARGET_TEMP_C: 40,
  SPA_MIN_MINUTES: 15,
  SPA_MAX_MINUTES: 20,
  /** Le spa vise 1 à 2 h avant le coucher. */
  SPA_BEFORE_BED_MIN_H: 1,
  SPA_BEFORE_BED_MAX_H: 2,
  /** La lumière rouge précède le spa d'au moins 45 min. */
  PBM_BEFORE_SPA_MIN_MINUTES: 45,
} as const;

export type FindingSeverity = "red" | "amber" | "info" | "ok";

export interface RecoveryFinding {
  id: string;
  severity: FindingSeverity;
  title: string;
  detail: string;
}

export interface RecoverySession {
  /** Instants ISO 8601, ou `null` si la modalité n'a pas eu lieu. */
  saunaAt: string | null;
  saunaMin: number | null;
  saunaTempC: number | null;
  spaAt: string | null;
  spaMin: number | null;
  spaTempC: number | null;
  pbmAt: string | null;
  pbmMin: number | null;
  hypervoltAt: string | null;
  hypervoltMin: number | null;
  mobilityMin: number | null;
}

export interface RecoveryContext {
  /** Fin de la dernière séance de résistance du jour. */
  lastResistanceEndAt: string | null;
  /** Heure de coucher habituelle, `HH:MM`. */
  habitualBedtime: string | null;
}

function hoursBetween(fromIso: string, toIso: string): number {
  return (Date.parse(toIso) - Date.parse(fromIso)) / 3_600_000;
}

function minutesBetween(fromIso: string, toIso: string): number {
  return (Date.parse(toIso) - Date.parse(fromIso)) / 60_000;
}

/** Instant du coucher le soir de la séance, déduit de l'heure habituelle. */
export function bedtimeFor(anchorIso: string, bedtime: string | null): string | null {
  if (!bedtime) return null;
  const match = /^(\d{2}):(\d{2})/.exec(bedtime);
  if (!match) return null;

  const anchor = new Date(Date.parse(anchorIso));
  const bed = new Date(anchor);
  bed.setHours(Number(match[1]), Number(match[2]), 0, 0);
  // Un coucher après minuit appartient au lendemain.
  if (bed.getTime() < anchor.getTime() - 6 * 3_600_000) {
    bed.setDate(bed.getDate() + 1);
  }
  return bed.toISOString();
}

/**
 * Évalue une soirée de récupération contre le protocole.
 *
 * Ne rend jamais de constat sur une modalité absente : ne rien faire n'est pas
 * une erreur, c'est une absence de donnée.
 */
export function evaluateRecovery(
  session: RecoverySession,
  context: RecoveryContext,
): RecoveryFinding[] {
  const findings: RecoveryFinding[] = [];

  // ── Sauna après résistance (SAUNA_CONFLICT) ──
  if (session.saunaAt && context.lastResistanceEndAt) {
    const delta = hoursBetween(context.lastResistanceEndAt, session.saunaAt);
    if (delta >= 0 && delta <= RECOVERY_PROTOCOL.SAUNA_CONFLICT_WINDOW_H) {
      findings.push({
        id: "SAUNA_CONFLICT",
        severity: "amber",
        title: "Sauna en fenêtre post-résistance",
        detail:
          `${fr(delta, 1)} h après la séance. Chaleur systémique dans la fenêtre ` +
          `d'adaptation — décaler à ≥ ${RECOVERY_PROTOCOL.SAUNA_CONFLICT_WINDOW_H}-` +
          `${RECOVERY_PROTOCOL.SAUNA_SAFE_DELAY_H} h.`,
      });
    } else if (delta > RECOVERY_PROTOCOL.SAUNA_CONFLICT_WINDOW_H) {
      findings.push({
        id: "SAUNA_TIMING",
        severity: "ok",
        title: "Sauna hors fenêtre",
        detail: `${fr(delta, 1)} h après la séance de résistance.`,
      });
    }
  }

  // ── Ordre PBM → spa (PBM_ORDER) ──
  if (session.pbmAt && session.spaAt) {
    const gap = minutesBetween(session.pbmAt, session.spaAt);
    if (gap < 0) {
      findings.push({
        id: "PBM_ORDER",
        severity: "info",
        title: "Ordre inversé",
        detail:
          `La lumière rouge est passée ${fr(Math.abs(gap), 0)} min après le spa. ` +
          `Inverser : rouge d'abord, spa ≥ ${RECOVERY_PROTOCOL.PBM_BEFORE_SPA_MIN_MINUTES} min après.`,
      });
    } else if (gap < RECOVERY_PROTOCOL.PBM_BEFORE_SPA_MIN_MINUTES) {
      findings.push({
        id: "PBM_GAP",
        severity: "info",
        title: "Intervalle rouge → spa trop court",
        detail:
          `${fr(gap, 0)} min entre la lumière rouge et le spa. ` +
          `Viser ≥ ${RECOVERY_PROTOCOL.PBM_BEFORE_SPA_MIN_MINUTES} min.`,
      });
    } else {
      findings.push({
        id: "PBM_ORDER",
        severity: "ok",
        title: "Ordre respecté",
        detail: `Lumière rouge ${fr(gap, 0)} min avant le spa.`,
      });
    }
  }

  // ── Température du spa (SPA_TEMP) ──
  if (session.spaTempC != null) {
    if (session.spaTempC < RECOVERY_PROTOCOL.SPA_MIN_TEMP_C) {
      findings.push({
        id: "SPA_TEMP",
        severity: "info",
        title: "Spa sous le seuil d'efficacité",
        detail:
          `${fr(session.spaTempC, 1)} °C. Cible ${RECOVERY_PROTOCOL.SPA_TARGET_TEMP_C} °C — ` +
          `sous ${RECOVERY_PROTOCOL.SPA_MIN_TEMP_C} °C, l'effet vasculaire recherché s'estompe.`,
      });
    } else {
      findings.push({
        id: "SPA_TEMP",
        severity: "ok",
        title: "Température dans la cible",
        detail: `${fr(session.spaTempC, 1)} °C.`,
      });
    }
  }

  // ── Durée du spa ──
  if (session.spaMin != null) {
    if (session.spaMin < RECOVERY_PROTOCOL.SPA_MIN_MINUTES) {
      findings.push({
        id: "SPA_DURATION",
        severity: "info",
        title: "Spa écourté",
        detail: `${session.spaMin} min. Cible ${RECOVERY_PROTOCOL.SPA_MIN_MINUTES}-${RECOVERY_PROTOCOL.SPA_MAX_MINUTES} min.`,
      });
    } else if (session.spaMin > RECOVERY_PROTOCOL.SPA_MAX_MINUTES) {
      findings.push({
        id: "SPA_DURATION",
        severity: "info",
        title: "Spa prolongé",
        detail: `${session.spaMin} min. Au-delà de ${RECOVERY_PROTOCOL.SPA_MAX_MINUTES} min, le gain plafonne.`,
      });
    }
  }

  // ── Spa avant le coucher ──
  if (session.spaAt && context.habitualBedtime) {
    const bed = bedtimeFor(session.spaAt, context.habitualBedtime);
    if (bed) {
      const before = hoursBetween(session.spaAt, bed);
      if (before < RECOVERY_PROTOCOL.SPA_BEFORE_BED_MIN_H) {
        findings.push({
          id: "SPA_BEDTIME",
          severity: "info",
          title: "Spa trop près du coucher",
          detail:
            `${fr(before, 1)} h avant le coucher. La chute de température ` +
            `corporelle qui favorise l'endormissement demande ` +
            `${RECOVERY_PROTOCOL.SPA_BEFORE_BED_MIN_H} à ${RECOVERY_PROTOCOL.SPA_BEFORE_BED_MAX_H} h.`,
        });
      } else if (before > RECOVERY_PROTOCOL.SPA_BEFORE_BED_MAX_H) {
        findings.push({
          id: "SPA_BEDTIME",
          severity: "info",
          title: "Spa loin du coucher",
          detail: `${fr(before, 1)} h avant le coucher — l'effet sur l'endormissement s'estompe.`,
        });
      } else {
        findings.push({
          id: "SPA_BEDTIME",
          severity: "ok",
          title: "Spa bien placé",
          detail: `${fr(before, 1)} h avant le coucher.`,
        });
      }
    }
  }

  return findings;
}

/** Ordre du protocole, pour la timeline de la soirée. */
export const PROTOCOL_ORDER = ["hypervolt", "pbm", "sauna", "spa", "mobility"] as const;
export type RecoveryModality = (typeof PROTOCOL_ORDER)[number];

export const MODALITY_LABELS: Record<RecoveryModality, string> = {
  hypervolt: "Hypervolt",
  pbm: "Lumière rouge",
  sauna: "Sauna",
  spa: "Spa",
  mobility: "Mobilité",
};

/** Compte les constats bloquants — ceux qui ne sont ni « ok » ni informatifs. */
export function countIssues(findings: RecoveryFinding[]): number {
  return findings.filter((f) => f.severity === "amber" || f.severity === "red").length;
}
