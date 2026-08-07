/**
 * BASELINE — état du jour (v0.3)
 *
 * Le HRI du §4.1 mesure la préparation au hockey et exige quatre tests de
 * terrain. Quand ces tests ne sont pas refaits, il affiche « — » pour toujours :
 * un cadran juste, mais mort.
 *
 * Ce score-ci répond à une autre question — **comment je vais aujourd'hui** — et
 * ne se nourrit que de ce qui rentre tout seul : la montre, la balance, le
 * sommeil. Il vit donc tous les jours.
 *
 * Le contrat, différent de celui du HRI et assumé comme tel :
 *
 * - **Un socle obligatoire.** Sans variabilité cardiaque ET sans sommeil, pas
 *   de chiffre. Ce sont les deux mesures sans lesquelles « comment je vais »
 *   n'a pas de réponse.
 * - **Le reste affine.** Les composantes présentes se partagent le score, et
 *   celui-ci dit toujours sur combien il repose. Un 78 sur quatre composantes
 *   et un 78 sur deux ne valent pas la même chose, et l'écran le montre.
 *
 * Fonctions pures, testées.
 */

export const READINESS = {
  /** Poids relatifs. Le socle pèse 65 des 100 points. */
  WEIGHTS: { variabilite: 35, sommeil: 30, repos: 20, charge: 15 },
  /** Sans ces deux-là, aucun chiffre. */
  SOCLE: ["variabilite", "sommeil"] as const,

  /** Rapport VFC 7 j ÷ 28 j : 1,0 = à son repère. */
  HRV_FLOOR: 0.8,
  HRV_CEILING: 1.1,

  /** Besoin de sommeil retenu, en minutes. */
  SLEEP_TARGET_MIN: 480,
  SLEEP_FLOOR_MIN: 300,
  /** Écart-type du coucher au-delà duquel la régularité pèse. */
  REGULARITY_GOOD_MIN: 30,
  REGULARITY_POOR_MIN: 90,

  /** Écart de FC de repos au repère 28 j, en battements. */
  RHR_GOOD_DELTA: 0,
  RHR_POOR_DELTA: 6,

  /**
   * Rapport de charge aiguë sur chronique. La fenêtre confortable est large :
   * en dessous on se désentraîne, au-dessus le risque monte.
   */
  ACWR_LOW: 0.8,
  ACWR_HIGH: 1.5,
} as const;

export type ComponentKey = keyof typeof READINESS.WEIGHTS;

export interface ReadinessInputs {
  /** Moyennes de la métrique de VFC retenue — jamais un mélange des deux. */
  hrv7: number | null;
  hrv28: number | null;
  /** Laquelle a servi, pour le dire à l'écran. */
  hrvMetric: string | null;

  sleep7Min: number | null;
  /** Écart-type des heures de coucher, en minutes. */
  bedtimeRegularityMin: number | null;

  rhrRecent: number | null;
  rhr28: number | null;

  /** Minutes d'effort, moyennes journalières sur 7 et 28 jours. */
  load7: number | null;
  load28: number | null;
}

export interface ComponentResult {
  key: ComponentKey;
  label: string;
  weight: number;
  /** `null` quand la composante n'a pas ses données. */
  score: number | null;
  /** Ce sur quoi elle s'appuie, en clair. */
  basis: string;
}

export interface Readiness {
  /** `null` quand le socle manque. */
  score: number | null;
  display: string;
  band: "solide" | "correct" | "fragile" | "à ménager" | null;
  components: ComponentResult[];
  /** Somme des poids des composantes disponibles, sur 100. */
  confidencePct: number;
  /** Ce qui manque, nommé. */
  missing: string[];
}

/** Interpole linéairement entre deux bornes, borné à [0, 1]. */
function ramp(value: number, low: number, high: number): number {
  if (high === low) return 0.5;
  return Math.min(1, Math.max(0, (value - low) / (high - low)));
}

const LABELS: Record<ComponentKey, string> = {
  variabilite: "Variabilité cardiaque",
  sommeil: "Sommeil",
  repos: "Fréquence au repos",
  charge: "Charge d'entraînement",
};

function scoreVariabilite(i: ReadinessInputs): { score: number | null; basis: string } {
  if (i.hrv7 == null || i.hrv28 == null || i.hrv28 === 0) {
    return { score: null, basis: "aucune mesure de variabilité" };
  }
  const ratio = i.hrv7 / i.hrv28;
  const metric = i.hrvMetric ? ` (${i.hrvMetric})` : "";
  return {
    score: ramp(ratio, READINESS.HRV_FLOOR, READINESS.HRV_CEILING),
    basis: `7 j ÷ 28 j = ${ratio.toFixed(2).replace(".", ",")}${metric}`,
  };
}

function scoreSommeil(i: ReadinessInputs): { score: number | null; basis: string } {
  if (i.sleep7Min == null) return { score: null, basis: "aucune nuit mesurée" };

  const duree = ramp(i.sleep7Min, READINESS.SLEEP_FLOOR_MIN, READINESS.SLEEP_TARGET_MIN);
  const heures = Math.floor(i.sleep7Min / 60);
  const minutes = Math.round(i.sleep7Min % 60);

  // La régularité ne pèse que si elle est connue : l'inventer à 1 gonflerait le
  // score des semaines où la montre n'a pas relevé l'heure du coucher.
  if (i.bedtimeRegularityMin == null) {
    return { score: duree, basis: `${heures} h ${String(minutes).padStart(2, "0")} en moyenne` };
  }

  const regularite =
    1 -
    ramp(
      i.bedtimeRegularityMin,
      READINESS.REGULARITY_GOOD_MIN,
      READINESS.REGULARITY_POOR_MIN,
    );

  return {
    score: duree * 0.7 + regularite * 0.3,
    basis:
      `${heures} h ${String(minutes).padStart(2, "0")} en moyenne, ` +
      `coucher à ± ${Math.round(i.bedtimeRegularityMin)} min`,
  };
}

function scoreRepos(i: ReadinessInputs): { score: number | null; basis: string } {
  if (i.rhrRecent == null || i.rhr28 == null) {
    return { score: null, basis: "aucune fréquence de repos" };
  }
  const delta = i.rhrRecent - i.rhr28;
  return {
    score: 1 - ramp(delta, READINESS.RHR_GOOD_DELTA, READINESS.RHR_POOR_DELTA),
    basis:
      `${Math.round(i.rhrRecent)} bpm contre ${Math.round(i.rhr28)} de repère ` +
      `(${delta >= 0 ? "+" : "−"}${Math.abs(Math.round(delta))})`,
  };
}

/**
 * La charge se juge par son rapport aigu sur chronique.
 *
 * Une valeur haute n'est pas « mauvaise » dans l'absolu — elle dit que la
 * semaine sort de l'ordinaire, ce qui pèse sur la disponibilité du jour.
 */
function scoreCharge(i: ReadinessInputs): { score: number | null; basis: string } {
  if (i.load7 == null || i.load28 == null || i.load28 === 0) {
    return { score: null, basis: "aucune séance enregistrée" };
  }
  const acwr = i.load7 / i.load28;
  const score =
    acwr < READINESS.ACWR_LOW
      ? ramp(acwr, 0, READINESS.ACWR_LOW)
      : acwr <= READINESS.ACWR_HIGH
        ? 1
        : 1 - ramp(acwr, READINESS.ACWR_HIGH, READINESS.ACWR_HIGH + 0.7);

  return { score, basis: `aigu ÷ chronique = ${acwr.toFixed(2).replace(".", ",")}` };
}

function bandOf(score: number): NonNullable<Readiness["band"]> {
  if (score >= 80) return "solide";
  if (score >= 60) return "correct";
  if (score >= 40) return "fragile";
  return "à ménager";
}

export function computeReadiness(inputs: ReadinessInputs): Readiness {
  const raw: Record<ComponentKey, { score: number | null; basis: string }> = {
    variabilite: scoreVariabilite(inputs),
    sommeil: scoreSommeil(inputs),
    repos: scoreRepos(inputs),
    charge: scoreCharge(inputs),
  };

  const components: ComponentResult[] = (
    Object.keys(READINESS.WEIGHTS) as ComponentKey[]
  ).map((key) => ({
    key,
    label: LABELS[key],
    weight: READINESS.WEIGHTS[key],
    score: raw[key].score,
    basis: raw[key].basis,
  }));

  const available = components.filter((c) => c.score != null);
  const totalWeight = available.reduce((a, c) => a + c.weight, 0);
  const missing = components.filter((c) => c.score == null).map((c) => c.label);

  const socleManquant = READINESS.SOCLE.filter((k) => raw[k].score == null);
  if (socleManquant.length > 0) {
    return {
      score: null,
      display: "— (socle manquant)",
      band: null,
      components,
      confidencePct: 0,
      missing: socleManquant.map((k) => LABELS[k]),
    };
  }

  // Les composantes disponibles se partagent les 100 points : le score reste
  // comparable d'un jour à l'autre même quand une composante s'absente.
  const score = Math.round(
    (available.reduce((a, c) => a + c.score! * c.weight, 0) / totalWeight) * 100,
  );

  return {
    score,
    display: String(score),
    band: bandOf(score),
    components,
    confidencePct: totalWeight,
    missing,
  };
}

/** « 78 · sur 3 composantes sur 4 » — le score ne ment jamais sur sa base. */
export function confidenceSentence(r: Readiness): string {
  const total = Object.keys(READINESS.WEIGHTS).length;
  const available = r.components.filter((c) => c.score != null).length;
  if (available === total) return "sur les 4 composantes";
  return `sur ${available} composante${available > 1 ? "s" : ""} sur ${total}`;
}
