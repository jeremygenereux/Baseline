/**
 * BASELINE — état du carnet de vaccination (v0.2)
 *
 * Un carnet n'est pas une liste : c'est un état à un instant donné. Ce module
 * dit ce qui est à jour, ce qui arrive à échéance et ce qui est en retard.
 *
 * Il ne prescrit rien. Les intervalles sont ceux du calendrier québécois pour
 * un adulte en bonne santé, et l'app le dit — la décision reste médicale.
 *
 * Fonctions pures, testées.
 */

export type ImmunizationStatus =
  | "à jour"
  | "bientôt dû"
  | "en retard"
  | "non couvert"
  | "sans rappel";

export interface BoosterSchedule {
  antigen: string;
  label: string;
  /** Intervalle de rappel en années. `null` = pas de rappel de routine. */
  intervalYears: number | null;
  note: string;
}

/**
 * Rappels de routine chez l'adulte. Ce qui n'y figure pas se considère comme
 * une série terminée : RRO, hépatites, VPH, pneumocoque, méningocoque.
 */
export const BOOSTER_SCHEDULES: BoosterSchedule[] = [
  {
    antigen: "dcat",
    label: "Diphtérie, coqueluche, tétanos",
    intervalYears: 10,
    note: "Rappel dcaT (d₂T₅) tous les 10 ans chez l'adulte.",
  },
  {
    antigen: "influenza",
    label: "Influenza saisonnier",
    intervalYears: 1,
    note: "Annuel, à l'automne.",
  },
  {
    antigen: "covid19",
    label: "COVID-19",
    intervalYears: null,
    note: "La recommandation varie selon la saison et le profil de risque — à valider médicalement.",
  },
];

/** Alerte quand l'échéance tombe dans les six mois. */
export const DUE_SOON_DAYS = 183;

export interface AntigenState {
  antigen: string;
  label: string;
  doses: number;
  lastOn: string | null;
  nextDueOn: string | null;
  status: ImmunizationStatus;
  /** Négatif si l'échéance est passée. */
  daysUntilDue: number | null;
  note: string;
  /** Immunité acquise par l'infection, sans vaccin. */
  natural: boolean;
}

function addYears(iso: string, years: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCFullYear(d.getUTCFullYear() + years);
  return d.toISOString().slice(0, 10);
}

function daysBetween(from: string, to: string): number {
  return Math.round(
    (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000,
  );
}

export interface DoseRecord {
  antigen: string;
  antigenLabel: string;
  administeredOn: string | null;
  kind: "vaccine" | "natural";
}

/**
 * Regroupe les doses par antigène et applique le calendrier de rappel.
 *
 * Un antigène sans calendrier connu ressort « sans rappel » plutôt que « à
 * jour » : ne pas savoir n'est pas la même chose que savoir que tout va bien.
 */
export function summarizeImmunizations(
  doses: DoseRecord[],
  today: string,
): AntigenState[] {
  const groups = new Map<string, DoseRecord[]>();
  for (const d of doses) {
    const list = groups.get(d.antigen) ?? [];
    list.push(d);
    groups.set(d.antigen, list);
  }

  const states: AntigenState[] = [];

  for (const [antigen, list] of groups) {
    const vaccines = list.filter((d) => d.kind === "vaccine");
    const natural = list.some((d) => d.kind === "natural");

    const dated = vaccines
      .map((d) => d.administeredOn)
      .filter((d): d is string => d != null)
      .sort();
    const lastOn = dated.length > 0 ? dated[dated.length - 1] : null;

    const schedule = BOOSTER_SCHEDULES.find((s) => s.antigen === antigen);
    const label = list[0].antigenLabel;

    if (!schedule || schedule.intervalYears == null || lastOn == null) {
      states.push({
        antigen,
        label,
        doses: vaccines.length,
        lastOn,
        nextDueOn: null,
        status: "sans rappel",
        daysUntilDue: null,
        note: schedule?.note ?? "Série considérée terminée — aucun rappel de routine.",
        natural,
      });
      continue;
    }

    const nextDueOn = addYears(lastOn, schedule.intervalYears);
    const daysUntilDue = daysBetween(today, nextDueOn);
    // Passé un intervalle complet de retard, « en retard de 5 800 jours » ne
    // veut plus rien dire : la couverture n'existe simplement plus.
    const intervalDays = schedule.intervalYears * 365;
    const status: ImmunizationStatus =
      daysUntilDue < -intervalDays
        ? "non couvert"
        : daysUntilDue < 0
          ? "en retard"
          : daysUntilDue <= DUE_SOON_DAYS
            ? "bientôt dû"
            : "à jour";

    states.push({
      antigen,
      label,
      doses: vaccines.length,
      lastOn,
      nextDueOn,
      status,
      daysUntilDue,
      note: schedule.note,
      natural,
    });
  }

  const RANK: Record<ImmunizationStatus, number> = {
    "non couvert": 0,
    "en retard": 1,
    "bientôt dû": 2,
    "à jour": 3,
    "sans rappel": 4,
  };

  return states.sort((a, b) => {
    const rank = RANK[a.status] - RANK[b.status];
    if (rank !== 0) return rank;
    return a.label.localeCompare(b.label, "fr");
  });
}

export function countDue(states: AntigenState[]): number {
  return states.filter(
    (s) =>
      s.status === "non couvert" ||
      s.status === "en retard" ||
      s.status === "bientôt dû",
  ).length;
}

// ─────────────────────────────────────────────────────────────
// Médicaments
// ─────────────────────────────────────────────────────────────

export interface PrescriptionRecord {
  drug: string;
  category: string | null;
  prescribedOn: string | null;
  status: string;
}

/**
 * Regroupe les ordonnances rapprochées dans le temps : quatre médicaments le
 * même jour racontent un épisode, pas quatre traitements indépendants.
 */
export function groupIntoEpisodes(
  prescriptions: PrescriptionRecord[],
  windowDays = 3,
): { date: string; items: PrescriptionRecord[] }[] {
  const dated = prescriptions
    .filter((p) => p.prescribedOn != null)
    .sort((a, b) => b.prescribedOn!.localeCompare(a.prescribedOn!));

  const episodes: { date: string; items: PrescriptionRecord[] }[] = [];

  for (const p of dated) {
    const current = episodes[episodes.length - 1];
    if (
      current &&
      Math.abs(daysBetween(p.prescribedOn!, current.date)) <= windowDays
    ) {
      current.items.push(p);
    } else {
      episodes.push({ date: p.prescribedOn!, items: [p] });
    }
  }

  return episodes;
}

/**
 * Une ordonnance ponctuelle n'est pas un traitement en cours.
 *
 * La distinction compte : présenter un opioïde prescrit en 2022 comme
 * « médicament actuel » serait faux, et dangereux si quelqu'un lisait le
 * dossier en urgence.
 */
export function activePrescriptions(
  prescriptions: (PrescriptionRecord & { stoppedOn?: string | null })[],
): PrescriptionRecord[] {
  return prescriptions.filter((p) => p.status === "active" && !p.stoppedOn);
}
