/**
 * BASELINE — indicateurs (v0.3)
 *
 * Soixante-dix mesures brutes ne disent rien. Un indicateur répond à une
 * question — « est-ce que mon cœur va bien ? » — en situant une valeur sur une
 * échelle nommée, plutôt qu'en affichant un nombre nu.
 *
 * Trois règles, et elles sont ce qui sépare un indicateur d'un gadget :
 *
 * 1. **Une bande sans repère est une opinion.** Chaque indicateur porte la
 *    source de son échelle, écrite à l'écran. Tu peux la contester.
 * 2. **Pas de données, pas de chiffre.** Un indicateur qui ne peut pas se
 *    calculer dit ce qui lui manque — il n'affiche pas une valeur par défaut.
 * 3. **La position n'est pas un verdict médical.** Ces échelles situent parmi
 *    des repères de population ; elles ne diagnostiquent rien.
 *
 * Fonctions pures, testées.
 */

export type Band = "optimal" | "bon" | "à surveiller" | "à corriger";

export const BAND_ORDER: Band[] = ["optimal", "bon", "à surveiller", "à corriger"];

/**
 * Une échelle : des seuils ordonnés et le sens dans lequel on la lit.
 *
 * `direction` dit où se trouve le bon côté — la FC de repos se lit vers le bas,
 * le VO₂max vers le haut.
 */
export interface Scale {
  /** Bornes croissantes séparant les bandes. */
  thresholds: [number, number, number];
  direction: "haut" | "bas";
  /** Bornes affichées de la jauge. */
  min: number;
  max: number;
  unit: string;
  /** D'où viennent ces seuils. Affiché tel quel. */
  reference: string;
}

export interface Indicator {
  key: string;
  label: string;
  /** La question à laquelle il répond. */
  question: string;
  value: number | null;
  band: Band | null;
  /** Position 0–1 sur la jauge, pour le dessin. */
  position: number | null;
  scale: Scale;
  /** Ce sur quoi le chiffre repose. */
  basis: string;
  /** Ce qui manque quand il n'y a pas de chiffre. */
  missing: string | null;
}

/** Situe une valeur dans sa bande. */
export function bandOf(value: number, scale: Scale): Band {
  const [a, b, c] = scale.thresholds;
  if (scale.direction === "bas") {
    if (value <= a) return "optimal";
    if (value <= b) return "bon";
    if (value <= c) return "à surveiller";
    return "à corriger";
  }
  if (value >= c) return "optimal";
  if (value >= b) return "bon";
  if (value >= a) return "à surveiller";
  return "à corriger";
}

/** Position sur la jauge, bornée — une valeur hors échelle colle au bord. */
export function positionOf(value: number, scale: Scale): number {
  const span = scale.max - scale.min;
  if (span === 0) return 0.5;
  return Math.min(1, Math.max(0, (value - scale.min) / span));
}

function build(
  key: string,
  label: string,
  question: string,
  scale: Scale,
  value: number | null,
  basis: string,
  missing: string,
): Indicator {
  if (value == null || !Number.isFinite(value)) {
    return {
      key,
      label,
      question,
      value: null,
      band: null,
      position: null,
      scale,
      basis: "",
      missing,
    };
  }
  return {
    key,
    label,
    question,
    value,
    band: bandOf(value, scale),
    position: positionOf(value, scale),
    scale,
    basis,
    missing: null,
  };
}

// ─────────────────────────────────────────────────────────────
// Les échelles, avec leurs repères
// ─────────────────────────────────────────────────────────────

export const SCALES = {
  restingHr: {
    thresholds: [52, 60, 70],
    direction: "bas",
    min: 38,
    max: 85,
    unit: "bpm",
    reference:
      "Repères usuels chez l'adulte entraîné : sous 52 excellent, jusqu'à 60 bon, " +
      "au-delà de 70 élevé. Ce qui compte davantage est ton propre écart au repère.",
  },
  hrvRatio: {
    thresholds: [0.85, 0.95, 1.05],
    direction: "haut",
    min: 0.6,
    max: 1.4,
    unit: "",
    reference:
      "Rapport de ta VFC des 7 derniers jours à celle des 28 derniers. C'est un " +
      "repère personnel, pas une norme de population — 1,00 veut dire « à ton niveau habituel ».",
  },
  vo2max: {
    thresholds: [43, 49, 55],
    direction: "haut",
    min: 30,
    max: 65,
    unit: "mL/kg/min",
    reference:
      "Repères indicatifs pour un homme de 20 à 29 ans. Une estimation de montre " +
      "vaut moins qu'une mesure de laboratoire : ton CPET fait foi.",
  },
  vascularAgeGap: {
    thresholds: [-2, 2, 6],
    direction: "bas",
    min: -12,
    max: 15,
    unit: "ans",
    reference:
      "Écart entre l'âge vasculaire estimé par la balance et ton âge réel. " +
      "Négatif = plus jeune que ton âge. L'estimation vient de la vitesse de l'onde de pouls.",
  },
  sleepDuration: {
    thresholds: [420, 450, 480],
    direction: "haut",
    min: 300,
    max: 540,
    unit: "min",
    reference:
      "Sept à neuf heures sont la fourchette recommandée chez l'adulte. " +
      "Le seuil « optimal » est posé à huit heures.",
  },
  bedtimeRegularity: {
    thresholds: [30, 60, 90],
    direction: "bas",
    min: 0,
    max: 150,
    unit: "min",
    reference:
      "Écart-type de ton heure de coucher sur 28 jours. La régularité pèse autant " +
      "que la durée sur la qualité du sommeil.",
  },
  deepShare: {
    thresholds: [13, 16, 20],
    direction: "haut",
    min: 5,
    max: 30,
    unit: "%",
    reference:
      "Le sommeil lent profond représente typiquement 13 à 23 % d'une nuit chez " +
      "l'adulte. La mesure vient de la montre, pas d'une polysomnographie.",
  },
  bodyFat: {
    thresholds: [18, 14, 10],
    direction: "bas",
    min: 5,
    max: 30,
    unit: "%",
    reference:
      "Repères pour un homme : 6 à 13 % chez l'athlète, 14 à 17 % en bonne forme, " +
      "18 à 24 % dans la moyenne. Mesure par bio-impédance, sensible à l'hydratation.",
  },
  visceralFat: {
    thresholds: [4, 8, 12],
    direction: "bas",
    min: 1,
    max: 20,
    unit: "",
    reference:
      "Indice sans unité de la balance Withings, pas une masse. Sous 5 est " +
      "considéré favorable par le fabricant.",
  },
  acwr: {
    thresholds: [1.3, 1.5, 1.8],
    direction: "bas",
    min: 0.3,
    max: 2.2,
    unit: "",
    reference:
      "Rapport de la charge des 7 derniers jours à celle des 28 derniers. " +
      "La fenêtre 0,8–1,3 est celle où la charge progresse sans à-coup.",
  },
} as const satisfies Record<string, Scale>;

// ─────────────────────────────────────────────────────────────
// Entrées et calcul
// ─────────────────────────────────────────────────────────────

export interface IndicatorInputs {
  restingHr7: number | null;
  restingHr28: number | null;
  hrv7: number | null;
  hrv28: number | null;
  hrvMetric: string | null;
  /** Mesure de laboratoire, quand elle existe — elle prime sur l'estimation. */
  vo2maxLab: number | null;
  vo2maxLabDate: string | null;
  /** Estimation de la montre. */
  vo2maxEstimated: number | null;
  vascularAge: number | null;
  ageYears: number | null;
  sleep7Min: number | null;
  bedtimeRegularityMin: number | null;
  deepSharePct: number | null;
  bodyFatPct: number | null;
  visceralFat: number | null;
  load7: number | null;
  load28: number | null;
}

const fr = (n: number, d = 1) => n.toFixed(d).replace(".", ",");

export function computeIndicators(i: IndicatorInputs): Record<string, Indicator[]> {
  const hrvRatio =
    i.hrv7 != null && i.hrv28 != null && i.hrv28 !== 0 ? i.hrv7 / i.hrv28 : null;
  const acwr =
    i.load7 != null && i.load28 != null && i.load28 !== 0 ? i.load7 / i.load28 : null;
  const vascularGap =
    i.vascularAge != null && i.ageYears != null ? i.vascularAge - i.ageYears : null;

  return {
    cardio: [
      build(
        "resting_hr",
        "Fréquence au repos",
        "Est-ce que mon cœur travaille peu au repos ?",
        SCALES.restingHr,
        i.restingHr7,
        i.restingHr28 != null
          ? `Moyenne 7 j. Ton repère 28 j est à ${Math.round(i.restingHr28)} bpm.`
          : "Moyenne des 7 derniers jours.",
        "Aucune fréquence de repos sur la fenêtre.",
      ),
      build(
        "hrv_ratio",
        "Variabilité cardiaque",
        "Est-ce que je récupère à mon niveau habituel ?",
        SCALES.hrvRatio,
        hrvRatio,
        i.hrvMetric
          ? `VFC 7 j ÷ 28 j, mesurée en ${i.hrvMetric}.`
          : "VFC 7 j ÷ 28 j.",
        "Pas assez de mesures de variabilité pour comparer les deux fenêtres.",
      ),
      // Une mesure de laboratoire prime sur une estimation de montre. Les
      // deux peuvent différer de dix points : classer « à corriger » sur la foi
      // du capteur alors qu'un CPET dit l'inverse serait faux.
      build(
        "vo2max",
        "Capacité aérobie",
        "Quelle cylindrée a mon moteur ?",
        SCALES.vo2max,
        i.vo2maxLab ?? i.vo2maxEstimated,
        i.vo2maxLab != null
          ? `Mesure de laboratoire${i.vo2maxLabDate ? ` du ${i.vo2maxLabDate}` : ""}.` +
            (i.vo2maxEstimated != null
              ? ` La montre estime ${fr(i.vo2maxEstimated)} — un capteur au poignet vaut moins qu'un masque.`
              : "")
          : "Estimation de la montre, faute de mesure de laboratoire.",
        "Aucun VO₂max, ni estimé ni mesuré.",
      ),
      build(
        "vascular_age",
        "Âge vasculaire",
        "Mes artères font-elles mon âge ?",
        SCALES.vascularAgeGap,
        vascularGap,
        i.vascularAge != null && i.ageYears != null
          ? `Âge vasculaire estimé ${fr(i.vascularAge)} ans contre ${i.ageYears} ans réels.`
          : "",
        i.vascularAge == null
          ? "La balance Withings n'a pas transmis d'âge vasculaire."
          : "Date de naissance absente du profil.",
      ),
    ],
    sommeil: [
      build(
        "sleep_duration",
        "Durée de sommeil",
        "Est-ce que je dors assez ?",
        SCALES.sleepDuration,
        i.sleep7Min,
        "Moyenne des 7 dernières nuits.",
        "Aucune nuit mesurée sur la fenêtre.",
      ),
      build(
        "bedtime_regularity",
        "Régularité du coucher",
        "Est-ce que je me couche à heure fixe ?",
        SCALES.bedtimeRegularity,
        i.bedtimeRegularityMin,
        "Écart-type des heures de coucher sur 28 jours.",
        "Pas assez d'heures de coucher relevées.",
      ),
      build(
        "deep_share",
        "Sommeil profond",
        "Mes nuits sont-elles réparatrices ?",
        SCALES.deepShare,
        i.deepSharePct,
        "Part du sommeil profond sur 28 jours.",
        "Aucune phase de sommeil détaillée.",
      ),
    ],
    corps: [
      build(
        "body_fat",
        "Masse grasse",
        "Quelle est ma composition ?",
        SCALES.bodyFat,
        i.bodyFatPct,
        "Dernière mesure de la balance.",
        "Aucune mesure de masse grasse.",
      ),
      build(
        "visceral_fat",
        "Graisse viscérale",
        "Où se loge la graisse ?",
        SCALES.visceralFat,
        i.visceralFat,
        "Indice de la balance Withings.",
        "La balance n'a pas transmis d'indice viscéral.",
      ),
    ],
    entrainement: [
      build(
        "acwr",
        "Charge d'entraînement",
        "Est-ce que j'en fais trop, ou trop peu ?",
        SCALES.acwr,
        acwr,
        "Minutes d'effort : 7 derniers jours ÷ 28 derniers jours.",
        "Aucune séance enregistrée sur la fenêtre.",
      ),
    ],
  };
}

/** L'indicateur le plus préoccupant d'un lot — celui à montrer en premier. */
export function mostConcerning(indicators: Indicator[]): Indicator | null {
  const scored = indicators.filter((i) => i.band != null);
  if (scored.length === 0) return null;
  return scored.sort(
    (a, b) => BAND_ORDER.indexOf(b.band!) - BAND_ORDER.indexOf(a.band!),
  )[0];
}
