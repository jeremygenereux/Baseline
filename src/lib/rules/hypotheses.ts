/**
 * BASELINE — hypothèses déclarées d'avance (v0.2)
 *
 * On ne cherche pas des liens : on en vérifie. Chaque entrée dit quelle
 * mesure on regarde contre quelle autre, avec quel décalage, dans quel sens on
 * s'attend au résultat, et pourquoi. Une hypothèse qu'on n'aurait pas su
 * justifier avant de voir les chiffres n'a rien à faire ici.
 *
 * C'est ce qui sépare une mesure d'une coïncidence. Croiser les soixante-dix
 * mesures du catalogue entre elles ferait près de cinq mille tests, dont deux
 * cent cinquante ressortiraient « significatifs » sans qu'aucun ne soit vrai.
 *
 * Le sens attendu n'est pas un filtre — un résultat contraire s'affiche, et
 * s'affiche comme contraire. C'est souvent l'information la plus utile.
 */

export type Series =
  /** Clé du catalogue Apple (`health_daily`). */
  | { source: "metric"; key: string }
  /** Colonne de `sleep_night`. */
  | { source: "sleep"; key: "totalMin" | "deepMin" | "remMin" | "awakeMin" | "bedtimeHour" }
  /** Minutes de séance du jour, toutes activités confondues. */
  | { source: "workout"; key: "minutes" };

export interface Hypothesis {
  id: string;
  /** Ce qu'on regarde en premier — la cause supposée. */
  from: Series;
  fromLabel: string;
  /** Ce qu'on regarde ensuite — l'effet supposé. */
  to: Series;
  toLabel: string;
  /** Décalage en jours : 1 = l'effet est cherché le lendemain. */
  lagDays: number;
  expected: "positive" | "négative";
  /** Pourquoi on s'attend à ce lien. Affiché tel quel. */
  rationale: string;
  family: "sommeil" | "charge" | "récupération" | "nutrition" | "environnement";
}

export const HYPOTHESES: Hypothesis[] = [
  // ── Sommeil ────────────────────────────────────────────────
  {
    id: "sleep_total_hrv",
    from: { source: "sleep", key: "totalMin" },
    fromLabel: "Durée de sommeil",
    to: { source: "metric", key: "hrv_sdnn" },
    toLabel: "VFC du matin",
    lagDays: 0,
    expected: "positive",
    rationale:
      "La VFC se mesure pendant le sommeil : une nuit plus longue laisse plus de " +
      "temps au tonus parasympathique de s'exprimer.",
    family: "sommeil",
  },
  {
    id: "sleep_deep_hrv",
    from: { source: "sleep", key: "deepMin" },
    fromLabel: "Sommeil profond",
    to: { source: "metric", key: "hrv_sdnn" },
    toLabel: "VFC du matin",
    lagDays: 0,
    expected: "positive",
    rationale:
      "Le sommeil lent profond est la phase de dominance parasympathique — c'est " +
      "là que la récupération autonome se joue.",
    family: "sommeil",
  },
  {
    id: "sleep_total_rhr",
    from: { source: "sleep", key: "totalMin" },
    fromLabel: "Durée de sommeil",
    to: { source: "metric", key: "resting_hr" },
    toLabel: "FC de repos",
    lagDays: 0,
    expected: "négative",
    rationale: "Une dette de sommeil élève la fréquence cardiaque de repos.",
    family: "sommeil",
  },
  {
    id: "bedtime_sleep_total",
    from: { source: "sleep", key: "bedtimeHour" },
    fromLabel: "Heure du coucher",
    to: { source: "sleep", key: "totalMin" },
    toLabel: "Durée de sommeil",
    lagDays: 0,
    expected: "négative",
    rationale:
      "Se coucher tard raccourcit la nuit quand l'heure du lever est contrainte.",
    family: "sommeil",
  },
  {
    id: "bedtime_rhr",
    from: { source: "sleep", key: "bedtimeHour" },
    fromLabel: "Heure du coucher",
    to: { source: "metric", key: "resting_hr" },
    toLabel: "FC de repos",
    lagDays: 0,
    expected: "positive",
    rationale:
      "Un coucher décalé désaligne le rythme circadien, ce qui se lit sur la FC " +
      "de repos du matin.",
    family: "sommeil",
  },
  {
    id: "awake_hrv",
    from: { source: "sleep", key: "awakeMin" },
    fromLabel: "Temps éveillé la nuit",
    to: { source: "metric", key: "hrv_sdnn" },
    toLabel: "VFC du matin",
    lagDays: 0,
    expected: "négative",
    rationale: "Un sommeil fragmenté récupère moins qu'un sommeil continu de même durée.",
    family: "sommeil",
  },

  // ── Charge d'entraînement ──────────────────────────────────
  {
    id: "training_rhr_next",
    from: { source: "workout", key: "minutes" },
    fromLabel: "Minutes de séance",
    to: { source: "metric", key: "resting_hr" },
    toLabel: "FC de repos du lendemain",
    lagDays: 1,
    expected: "positive",
    rationale:
      "Une charge élevée laisse une empreinte sympathique qui se lit le matin " +
      "suivant — le signal de base du suivi de charge.",
    family: "charge",
  },
  {
    id: "training_hrv_next",
    from: { source: "workout", key: "minutes" },
    fromLabel: "Minutes de séance",
    to: { source: "metric", key: "hrv_sdnn" },
    toLabel: "VFC du lendemain",
    lagDays: 1,
    expected: "négative",
    rationale: "La VFC chute au lendemain d'une charge que le corps n'a pas encore absorbée.",
    family: "charge",
  },
  {
    id: "training_deep_sleep",
    from: { source: "workout", key: "minutes" },
    fromLabel: "Minutes de séance",
    to: { source: "sleep", key: "deepMin" },
    toLabel: "Sommeil profond de la nuit",
    lagDays: 1,
    expected: "positive",
    rationale: "L'exercice augmente la pression de sommeil lent profond.",
    family: "charge",
  },
  {
    id: "active_energy_sleep",
    from: { source: "metric", key: "active_energy" },
    fromLabel: "Dépense active",
    to: { source: "sleep", key: "totalMin" },
    toLabel: "Durée de sommeil",
    lagDays: 1,
    expected: "positive",
    rationale: "Une journée dépensée appelle une nuit plus longue.",
    family: "charge",
  },
  {
    id: "steps_sleep",
    from: { source: "metric", key: "steps" },
    fromLabel: "Pas",
    to: { source: "sleep", key: "totalMin" },
    toLabel: "Durée de sommeil",
    lagDays: 1,
    expected: "positive",
    rationale:
      "L'activité de faible intensité compte aussi dans la pression de sommeil, " +
      "indépendamment des séances.",
    family: "charge",
  },

  // ── Récupération et signaux d'alerte ───────────────────────
  {
    id: "wrist_temp_rhr",
    from: { source: "metric", key: "wrist_temp" },
    fromLabel: "Température au poignet",
    to: { source: "metric", key: "resting_hr" },
    toLabel: "FC de repos",
    lagDays: 0,
    expected: "positive",
    rationale:
      "L'écart de température nocturne monte avant les symptômes d'infection, " +
      "et la FC de repos suit.",
    family: "récupération",
  },
  {
    id: "wrist_temp_hrv",
    from: { source: "metric", key: "wrist_temp" },
    fromLabel: "Température au poignet",
    to: { source: "metric", key: "hrv_sdnn" },
    toLabel: "VFC du matin",
    lagDays: 0,
    expected: "négative",
    rationale: "Même signal, vu par l'autre versant : la VFC s'effondre quand le corps lutte.",
    family: "récupération",
  },
  {
    id: "resp_rate_hrv",
    from: { source: "metric", key: "respiratory_rate" },
    fromLabel: "Fréquence respiratoire",
    to: { source: "metric", key: "hrv_sdnn" },
    toLabel: "VFC du matin",
    lagDays: 0,
    expected: "négative",
    rationale:
      "Une respiration nocturne accélérée accompagne un stress physiologique, " +
      "quelle qu'en soit l'origine.",
    family: "récupération",
  },
  {
    id: "hrv_walking_hr",
    from: { source: "metric", key: "hrv_sdnn" },
    fromLabel: "VFC du matin",
    to: { source: "metric", key: "walking_hr" },
    toLabel: "FC de marche",
    lagDays: 0,
    expected: "négative",
    rationale:
      "Un jour bien récupéré, le même effort de marche coûte moins de battements.",
    family: "récupération",
  },

  // ── Nutrition ──────────────────────────────────────────────
  {
    id: "caffeine_sleep",
    from: { source: "metric", key: "diet_caffeine" },
    fromLabel: "Caféine",
    to: { source: "sleep", key: "totalMin" },
    toLabel: "Durée de sommeil",
    lagDays: 1,
    expected: "négative",
    rationale:
      "La demi-vie de la caféine est de cinq à six heures : une prise d'après-midi " +
      "pèse encore au coucher.",
    family: "nutrition",
  },
  {
    id: "caffeine_deep",
    from: { source: "metric", key: "diet_caffeine" },
    fromLabel: "Caféine",
    to: { source: "sleep", key: "deepMin" },
    toLabel: "Sommeil profond",
    lagDays: 1,
    expected: "négative",
    rationale:
      "La caféine réduit le sommeil lent profond même quand elle n'empêche pas " +
      "de s'endormir — c'est son effet le plus discret.",
    family: "nutrition",
  },
  {
    id: "energy_weight",
    from: { source: "metric", key: "diet_energy" },
    fromLabel: "Apport énergétique",
    to: { source: "metric", key: "body_mass" },
    toLabel: "Poids une semaine plus tard",
    lagDays: 7,
    expected: "positive",
    rationale:
      "Le bilan énergétique met des jours à se voir sur la balance : le décalage " +
      "d'une semaine est ce qui rend le lien lisible.",
    family: "nutrition",
  },
  {
    id: "water_rhr",
    from: { source: "metric", key: "diet_water" },
    fromLabel: "Eau bue",
    to: { source: "metric", key: "resting_hr" },
    toLabel: "FC de repos du lendemain",
    lagDays: 1,
    expected: "négative",
    rationale:
      "L'hypovolémie fait monter la fréquence cardiaque de repos ; l'hydratation " +
      "de la veille devrait donc l'abaisser.",
    family: "nutrition",
  },

  // ── Environnement ──────────────────────────────────────────
  {
    id: "daylight_sleep",
    from: { source: "metric", key: "daylight_time" },
    fromLabel: "Temps à la lumière du jour",
    to: { source: "sleep", key: "totalMin" },
    toLabel: "Durée de sommeil",
    lagDays: 0,
    expected: "positive",
    rationale:
      "L'exposition lumineuse diurne cale le rythme circadien et avance " +
      "l'endormissement.",
    family: "environnement",
  },
  {
    id: "daylight_bedtime",
    from: { source: "metric", key: "daylight_time" },
    fromLabel: "Temps à la lumière du jour",
    to: { source: "sleep", key: "bedtimeHour" },
    toLabel: "Heure du coucher",
    lagDays: 0,
    expected: "négative",
    rationale: "Même mécanisme, vu sur l'heure d'endormissement plutôt que sur la durée.",
    family: "environnement",
  },
  {
    id: "mindful_hrv",
    from: { source: "metric", key: "mindful_minutes" },
    fromLabel: "Minutes de pleine conscience",
    to: { source: "metric", key: "hrv_sdnn" },
    toLabel: "VFC du lendemain",
    lagDays: 1,
    expected: "positive",
    rationale:
      "La respiration lente augmente le tonus vagal ; l'effet devrait se lire " +
      "sur la mesure nocturne suivante.",
    family: "environnement",
  },
];

export const FAMILY_LABEL: Record<Hypothesis["family"], string> = {
  sommeil: "Sommeil",
  charge: "Charge d'entraînement",
  récupération: "Récupération",
  nutrition: "Nutrition",
  environnement: "Environnement",
};

/** Clé unique d'une série, pour indexer les données chargées. */
export function seriesKey(s: Series): string {
  return `${s.source}:${s.key}`;
}

/** Toutes les séries à charger, sans doublon. */
export function requiredSeries(): Series[] {
  const seen = new Map<string, Series>();
  for (const h of HYPOTHESES) {
    seen.set(seriesKey(h.from), h.from);
    seen.set(seriesKey(h.to), h.to);
  }
  return [...seen.values()];
}
