/**
 * BASELINE — catalogue des mesures d'Apple Santé (v0.2)
 *
 * Apple exporte une centaine de types. Les entasser dans les colonnes du §3
 * demanderait une migration par type et finirait par tordre le schéma. On les
 * range donc dans une table générique (`health_daily`), et ce catalogue est ce
 * qui donne un sens à chaque clé : nom, unité, famille, mode d'agrégation.
 *
 * Les tables du §3 — `vitals_daily`, `nutrition_daily` — restent la couche que
 * les moteurs de règles jugent. Ce catalogue est l'archive de tout ce qu'Apple
 * a donné, y compris ce dont aucune règle ne se sert encore.
 *
 * Fonctions pures, testées.
 */

export type Agg = "sum" | "mean" | "max" | "min" | "last";

export type Category =
  | "activite"
  | "cardio"
  | "respiratoire"
  | "corps"
  | "sommeil"
  | "nutrition"
  | "mobilite"
  | "environnement"
  | "mental";

export const CATEGORY_LABEL: Record<Category, string> = {
  activite: "Activité",
  cardio: "Cardio",
  respiratoire: "Respiratoire",
  corps: "Composition corporelle",
  sommeil: "Sommeil",
  nutrition: "Nutrition",
  mobilite: "Marche et course",
  environnement: "Environnement",
  mental: "Mental",
};

/** Ordre d'affichage — du plus structurant au plus accessoire. */
export const CATEGORY_ORDER: Category[] = [
  "cardio",
  "sommeil",
  "activite",
  "mobilite",
  "corps",
  "respiratoire",
  "nutrition",
  "environnement",
  "mental",
];

export interface Metric {
  /** Clé stable, utilisée en base. */
  key: string;
  /**
   * Suffixe du type HealthKit, sans son préfixe. Absent pour les mesures
   * qu'Apple n'expose pas — la balance Withings en fournit plusieurs.
   */
  hk?: string;
  label: string;
  /** Unité canonique dans laquelle BaseLine stocke. */
  unit: string;
  category: Category;
  agg: Agg;
  decimals: number;
  /**
   * Multiplicateur appliqué après normalisation d'unité. Sert aux types
   * qu'Apple exporte en fraction alors que l'unité annoncée est « % ».
   */
  scale?: number;
  /**
   * Mesure centrée sur zéro — un écart à un repère, pas une quantité. Une
   * variation relative y est absurde : de 0,09 à 0,28 °C n'est pas « +213 % ».
   */
  centered?: boolean;
  /**
   * Grandeur physique, quand la mesure se convertit selon la préférence
   * d'unités. Absent = sans dimension (des pas, un pourcentage, des bpm).
   */
  quantity?: "mass" | "distance" | "temp" | "volume" | "energy" | "speed";
  note?: string;
}

/**
 * Le catalogue. `agg` dit comment résumer une journée :
 * `sum` pour ce qui s'accumule, `mean` pour un état, `last` pour une mesure
 * ponctuelle qu'on refait, `max` pour une performance.
 */
export const METRICS: Metric[] = [
  // ── Cardio ────────────────────────────────────────────────
  { key: "resting_hr", hk: "RestingHeartRate", label: "FC de repos", unit: "bpm", category: "cardio", agg: "mean", decimals: 0 },
  { key: "walking_hr", hk: "WalkingHeartRateAverage", label: "FC de marche", unit: "bpm", category: "cardio", agg: "mean", decimals: 0 },
  { key: "heart_rate", hk: "HeartRate", label: "FC (tous relevés)", unit: "bpm", category: "cardio", agg: "mean", decimals: 0 },
  { key: "heart_rate_max", hk: "HeartRate", label: "FC maximale du jour", unit: "bpm", category: "cardio", agg: "max", decimals: 0 },
  {
    key: "hrv_sdnn",
    hk: "HeartRateVariabilitySDNN",
    label: "VFC (SDNN)",
    unit: "ms",
    category: "cardio",
    agg: "mean",
    decimals: 1,
    note: "Apple ne mesure que la SDNN. Elle ne se moyenne jamais avec une RMSSD.",
  },
  { key: "hr_recovery_1min", hk: "HeartRateRecoveryOneMinute", label: "Récupération FC à 1 min", unit: "bpm", category: "cardio", agg: "max", decimals: 0 },
  { key: "vo2max", hk: "VO2Max", label: "VO₂max estimé", unit: "mL/kg/min", category: "cardio", agg: "max", decimals: 1, note: "Estimation de la montre, pas une mesure de laboratoire." },
  { key: "bp_systolic", hk: "BloodPressureSystolic", label: "Pression systolique", unit: "mmHg", category: "cardio", agg: "mean", decimals: 0 },
  { key: "bp_diastolic", hk: "BloodPressureDiastolic", label: "Pression diastolique", unit: "mmHg", category: "cardio", agg: "mean", decimals: 0 },
  { key: "afib_burden", hk: "AtrialFibrillationBurden", label: "Charge de fibrillation", unit: "%", category: "cardio", agg: "mean", decimals: 1, scale: 100 },

  // ── Respiratoire ──────────────────────────────────────────
  { key: "respiratory_rate", hk: "RespiratoryRate", label: "Fréquence respiratoire", unit: "resp/min", category: "respiratoire", agg: "mean", decimals: 1 },
  { key: "spo2", hk: "OxygenSaturation", label: "Saturation en oxygène", unit: "%", category: "respiratoire", agg: "mean", decimals: 1, scale: 100 },
  { key: "spo2_min", hk: "OxygenSaturation", label: "Saturation minimale", unit: "%", category: "respiratoire", agg: "min", decimals: 1, scale: 100 },
  { key: "fvc", hk: "ForcedVitalCapacity", label: "Capacité vitale forcée", unit: "L", category: "respiratoire", agg: "max", decimals: 2 },
  { key: "fev1", hk: "ForcedExpiratoryVolume1", label: "VEMS", unit: "L", category: "respiratoire", agg: "max", decimals: 2 },
  { key: "peak_flow", hk: "PeakExpiratoryFlowRate", label: "Débit expiratoire de pointe", unit: "L/min", category: "respiratoire", agg: "max", decimals: 0 },

  // ── Activité ──────────────────────────────────────────────
  { key: "steps", hk: "StepCount", label: "Pas", unit: "pas", category: "activite", agg: "sum", decimals: 0 },
  { key: "distance_walk_run", quantity: "distance", hk: "DistanceWalkingRunning", label: "Distance marche et course", unit: "km", category: "activite", agg: "sum", decimals: 2 },
  { key: "distance_cycling", quantity: "distance", hk: "DistanceCycling", label: "Distance à vélo", unit: "km", category: "activite", agg: "sum", decimals: 2 },
  { key: "distance_swimming", quantity: "distance", hk: "DistanceSwimming", label: "Distance à la nage", unit: "km", category: "activite", agg: "sum", decimals: 3 },
  { key: "distance_snow", quantity: "distance", hk: "DistanceDownhillSnowSports", label: "Descente en ski", unit: "km", category: "activite", agg: "sum", decimals: 2 },
  { key: "flights_climbed", hk: "FlightsClimbed", label: "Étages montés", unit: "étages", category: "activite", agg: "sum", decimals: 0 },
  { key: "active_energy", quantity: "energy", hk: "ActiveEnergyBurned", label: "Dépense active", unit: "kcal", category: "activite", agg: "sum", decimals: 0 },
  { key: "basal_energy", quantity: "energy", hk: "BasalEnergyBurned", label: "Dépense au repos", unit: "kcal", category: "activite", agg: "sum", decimals: 0 },
  { key: "exercise_time", hk: "AppleExerciseTime", label: "Minutes d'exercice", unit: "min", category: "activite", agg: "sum", decimals: 0 },
  { key: "stand_time", hk: "AppleStandTime", label: "Minutes debout", unit: "min", category: "activite", agg: "sum", decimals: 0 },
  { key: "swim_strokes", hk: "SwimmingStrokeCount", label: "Mouvements de nage", unit: "mvts", category: "activite", agg: "sum", decimals: 0 },
  {
    key: "physical_effort",
    hk: "PhysicalEffort",
    label: "Effort physique",
    unit: "kcal/h·kg",
    category: "activite",
    agg: "mean",
    decimals: 2,
    note: "Intensité instantanée estimée par la montre, rapportée au poids du corps — l'équivalent des MET.",
  },
  { key: "distance_paddle", quantity: "distance", hk: "DistancePaddleSports", label: "Distance à la pagaie", unit: "km", category: "activite", agg: "sum", decimals: 2 },
  { key: "paddle_speed", quantity: "speed", hk: "PaddleSportsSpeed", label: "Vitesse à la pagaie", unit: "km/h", category: "activite", agg: "mean", decimals: 2 },
  { key: "underwater_depth", hk: "UnderwaterDepth", label: "Profondeur de plongée", unit: "m", category: "activite", agg: "max", decimals: 1 },
  {
    key: "stand_hours",
    label: "Heures debout",
    unit: "h",
    category: "activite",
    agg: "sum",
    decimals: 0,
    note: "Les heures où la montre a compté au moins une minute debout — le compte des anneaux Apple.",
  },

  // ── Marche et course ──────────────────────────────────────
  { key: "walking_speed", quantity: "speed", hk: "WalkingSpeed", label: "Vitesse de marche", unit: "km/h", category: "mobilite", agg: "mean", decimals: 2 },
  { key: "walking_step_length", hk: "WalkingStepLength", label: "Longueur de pas", unit: "cm", category: "mobilite", agg: "mean", decimals: 1 },
  {
    key: "walking_asymmetry",
    hk: "WalkingAsymmetryPercentage",
    label: "Asymétrie de marche",
    unit: "%",
    category: "mobilite",
    agg: "mean",
    decimals: 1,
    scale: 100,
    note: "Part du temps de marche où les deux jambes ne se répondent pas symétriquement.",
  },
  { key: "walking_double_support", hk: "WalkingDoubleSupportPercentage", label: "Double appui", unit: "%", category: "mobilite", agg: "mean", decimals: 1, scale: 100 },
  { key: "walking_steadiness", hk: "AppleWalkingSteadiness", label: "Stabilité de la marche", unit: "%", category: "mobilite", agg: "mean", decimals: 1, scale: 100 },
  { key: "six_minute_walk", hk: "SixMinuteWalkTestDistance", label: "Test de marche de 6 min", unit: "m", category: "mobilite", agg: "max", decimals: 0 },
  { key: "stair_ascent_speed", hk: "StairAscentSpeed", label: "Vitesse de montée d'escalier", unit: "m/s", category: "mobilite", agg: "mean", decimals: 2 },
  { key: "stair_descent_speed", hk: "StairDescentSpeed", label: "Vitesse de descente d'escalier", unit: "m/s", category: "mobilite", agg: "mean", decimals: 2 },
  { key: "running_speed", quantity: "speed", hk: "RunningSpeed", label: "Vitesse de course", unit: "km/h", category: "mobilite", agg: "mean", decimals: 2 },
  { key: "running_power", hk: "RunningPower", label: "Puissance en course", unit: "W", category: "mobilite", agg: "mean", decimals: 0 },
  { key: "running_stride_length", hk: "RunningStrideLength", label: "Longueur de foulée", unit: "cm", category: "mobilite", agg: "mean", decimals: 1 },
  { key: "running_vertical_oscillation", hk: "RunningVerticalOscillation", label: "Oscillation verticale", unit: "cm", category: "mobilite", agg: "mean", decimals: 1 },
  { key: "running_ground_contact", hk: "RunningGroundContactTime", label: "Temps de contact au sol", unit: "ms", category: "mobilite", agg: "mean", decimals: 0 },

  // ── Composition corporelle ────────────────────────────────
  { key: "body_mass", quantity: "mass", hk: "BodyMass", label: "Poids", unit: "kg", category: "corps", agg: "last", decimals: 2 },
  { key: "bmi", hk: "BodyMassIndex", label: "IMC", unit: "", category: "corps", agg: "last", decimals: 1 },
  { key: "body_fat_pct", hk: "BodyFatPercentage", label: "Masse grasse", unit: "%", category: "corps", agg: "last", decimals: 1, scale: 100 },
  { key: "lean_mass", quantity: "mass", hk: "LeanBodyMass", label: "Masse maigre", unit: "kg", category: "corps", agg: "last", decimals: 2 },
  { key: "waist", hk: "WaistCircumference", label: "Tour de taille", unit: "cm", category: "corps", agg: "last", decimals: 1 },
  { key: "body_temp", quantity: "temp", hk: "BodyTemperature", label: "Température corporelle", unit: "°C", category: "corps", agg: "mean", decimals: 2 },
  {
    key: "wrist_temp",
    quantity: "temp",
    hk: "AppleSleepingWristTemperature",
    label: "Température au poignet",
    unit: "°C",
    category: "corps",
    agg: "mean",
    decimals: 2,
    centered: true,
    note: "Écart au repère personnel de la montre pendant le sommeil — un marqueur précoce d'infection.",
  },

  { key: "water_temp", quantity: "temp", hk: "WaterTemperature", label: "Température de l'eau", unit: "°C", category: "environnement", agg: "mean", decimals: 1 },
  { key: "sound_reduction", hk: "EnvironmentalSoundReduction", label: "Réduction de bruit", unit: "dB", category: "environnement", agg: "mean", decimals: 0, note: "Atténuation mesurée par les AirPods en réduction de bruit active." },
  { key: "audio_exposure_events", label: "Alertes d'exposition sonore", unit: "", category: "environnement", agg: "sum", decimals: 0 },
  { key: "handwashing_count", label: "Lavages de mains", unit: "", category: "corps", agg: "sum", decimals: 0 },
  { key: "toothbrushing_count", label: "Brossages de dents", unit: "", category: "corps", agg: "sum", decimals: 0 },
  { key: "high_hr_events", label: "Alertes de FC haute", unit: "", category: "cardio", agg: "sum", decimals: 0, note: "Alertes de la montre : FC élevée sans activité détectée. Un événement, pas une mesure continue." },
  { key: "sexual_activity", label: "Activité sexuelle", unit: "", category: "corps", agg: "sum", decimals: 0 },
  { key: "times_fallen", hk: "NumberOfTimesFallen", label: "Chutes détectées", unit: "", category: "mobilite", agg: "sum", decimals: 0 },
  {
    key: "symptom_count",
    label: "Symptômes signalés",
    unit: "",
    category: "corps",
    agg: "sum",
    decimals: 0,
    note:
      "Tous types confondus — mal de tête, gorge, fatigue, congestion, sueurs nocturnes… " +
      "Le détail reste dans l'export ; ici, c'est le signal « quelque chose ne va pas » qui se croise.",
  },

  // ── Nutrition ─────────────────────────────────────────────
  { key: "diet_energy", quantity: "energy", hk: "DietaryEnergyConsumed", label: "Apport énergétique", unit: "kcal", category: "nutrition", agg: "sum", decimals: 0 },
  { key: "diet_protein", hk: "DietaryProtein", label: "Protéines", unit: "g", category: "nutrition", agg: "sum", decimals: 1 },
  { key: "diet_carbs", hk: "DietaryCarbohydrates", label: "Glucides", unit: "g", category: "nutrition", agg: "sum", decimals: 1 },
  { key: "diet_fat", hk: "DietaryFatTotal", label: "Lipides", unit: "g", category: "nutrition", agg: "sum", decimals: 1 },
  { key: "diet_fat_sat", hk: "DietaryFatSaturated", label: "Lipides saturés", unit: "g", category: "nutrition", agg: "sum", decimals: 1 },
  { key: "diet_fiber", hk: "DietaryFiber", label: "Fibres", unit: "g", category: "nutrition", agg: "sum", decimals: 1 },
  { key: "diet_sugar", hk: "DietarySugar", label: "Sucres", unit: "g", category: "nutrition", agg: "sum", decimals: 1 },
  { key: "diet_sodium", hk: "DietarySodium", label: "Sodium", unit: "mg", category: "nutrition", agg: "sum", decimals: 0 },
  { key: "diet_potassium", hk: "DietaryPotassium", label: "Potassium", unit: "mg", category: "nutrition", agg: "sum", decimals: 0 },
  { key: "diet_calcium", hk: "DietaryCalcium", label: "Calcium", unit: "mg", category: "nutrition", agg: "sum", decimals: 0 },
  { key: "diet_iron", hk: "DietaryIron", label: "Fer", unit: "mg", category: "nutrition", agg: "sum", decimals: 1 },
  { key: "diet_magnesium", hk: "DietaryMagnesium", label: "Magnésium", unit: "mg", category: "nutrition", agg: "sum", decimals: 0 },
  { key: "diet_zinc", hk: "DietaryZinc", label: "Zinc", unit: "mg", category: "nutrition", agg: "sum", decimals: 1 },
  { key: "diet_vitamin_c", hk: "DietaryVitaminC", label: "Vitamine C", unit: "mg", category: "nutrition", agg: "sum", decimals: 0 },
  { key: "diet_vitamin_d", hk: "DietaryVitaminD", label: "Vitamine D", unit: "µg", category: "nutrition", agg: "sum", decimals: 1 },
  { key: "diet_cholesterol", hk: "DietaryCholesterol", label: "Cholestérol alimentaire", unit: "mg", category: "nutrition", agg: "sum", decimals: 0 },
  { key: "diet_caffeine", hk: "DietaryCaffeine", label: "Caféine", unit: "mg", category: "nutrition", agg: "sum", decimals: 0 },
  { key: "diet_water", quantity: "volume", hk: "DietaryWater", label: "Eau bue", unit: "mL", category: "nutrition", agg: "sum", decimals: 0 },

  // ── Environnement ─────────────────────────────────────────
  { key: "audio_exposure_env", hk: "EnvironmentalAudioExposure", label: "Exposition sonore ambiante", unit: "dB", category: "environnement", agg: "mean", decimals: 1 },
  { key: "audio_exposure_headphones", hk: "HeadphoneAudioExposure", label: "Exposition sonore au casque", unit: "dB", category: "environnement", agg: "mean", decimals: 1 },
  { key: "daylight_time", hk: "TimeInDaylight", label: "Temps à la lumière du jour", unit: "min", category: "environnement", agg: "sum", decimals: 0 },
  { key: "uv_exposure", hk: "UVExposure", label: "Indice UV", unit: "", category: "environnement", agg: "max", decimals: 0 },

  // ── Mental ────────────────────────────────────────────────
  { key: "mindful_minutes", hk: "MindfulSession", label: "Minutes de pleine conscience", unit: "min", category: "mental", agg: "sum", decimals: 0 },

  // ── Propres à la balance Withings ─────────────────────────
  // Apple n'expose aucune de celles-ci : elles n'ont pas de type HealthKit.
  { key: "fat_mass", quantity: "mass", label: "Masse grasse (poids)", unit: "kg", category: "corps", agg: "last", decimals: 2 },
  { key: "muscle_mass", quantity: "mass", label: "Masse musculaire", unit: "kg", category: "corps", agg: "last", decimals: 2 },
  { key: "bone_mass", quantity: "mass", label: "Masse osseuse", unit: "kg", category: "corps", agg: "last", decimals: 2 },
  { key: "hydration_kg", quantity: "mass", label: "Eau corporelle", unit: "kg", category: "corps", agg: "last", decimals: 2 },
  {
    key: "scale_pulse",
    label: "Pouls à la pesée",
    unit: "bpm",
    category: "cardio",
    agg: "last",
    decimals: 0,
    note:
      "Relevé ponctuel pendant la pesée, debout. Ce n'est pas une FC de repos : " +
      "les deux ne se comparent pas et vivent dans des mesures distinctes.",
  },
  {
    key: "basal_metabolic_rate",
    quantity: "energy",
    label: "Métabolisme de repos",
    unit: "kcal",
    category: "corps",
    agg: "last",
    decimals: 0,
    note: "Dépense au repos estimée par la balance à partir de la masse maigre.",
  },
  {
    key: "extracellular_water",
    quantity: "mass",
    label: "Eau extracellulaire",
    unit: "kg",
    category: "corps",
    agg: "last",
    decimals: 2,
  },
  {
    key: "intracellular_water",
    quantity: "mass",
    label: "Eau intracellulaire",
    unit: "kg",
    category: "corps",
    agg: "last",
    decimals: 2,
  },
  {
    key: "visceral_fat",
    label: "Graisse viscérale",
    unit: "",
    category: "corps",
    agg: "last",
    decimals: 1,
    note: "Indice sans unité de la balance Withings, pas une masse en kilogrammes.",
  },
  {
    key: "vascular_age",
    label: "Âge vasculaire",
    unit: "ans",
    category: "cardio",
    agg: "last",
    decimals: 1,
    note: "Estimation de la balance à partir de la vitesse de l'onde de pouls. À comparer à l'âge réel.",
  },
  {
    key: "pulse_wave_velocity",
    label: "Vitesse de l'onde de pouls",
    unit: "m/s",
    category: "cardio",
    agg: "last",
    decimals: 2,
    note: "Marqueur de rigidité artérielle, mesuré par la balance Withings.",
  },
  {
    key: "metabolic_age",
    label: "Âge métabolique",
    unit: "ans",
    category: "corps",
    agg: "last",
    decimals: 0,
    note:
      "Estimation de la balance à partir du métabolisme de repos. À comparer à " +
      "l'âge réel, comme l'âge vasculaire — ni l'un ni l'autre n'est une mesure clinique.",
  },
  {
    key: "breathing_disturbances",
    hk: "AppleSleepingBreathingDisturbances",
    label: "Perturbations respiratoires (nuit)",
    unit: "",
    category: "sommeil",
    agg: "mean",
    decimals: 1,
    note: "Indice Apple des irrégularités respiratoires pendant le sommeil — pas un diagnostic d'apnée.",
  },
  {
    key: "skin_temp",
    label: "Température cutanée",
    unit: "°C",
    category: "corps",
    agg: "mean",
    decimals: 2,
    quantity: "temp",
    note:
      "Prise à la surface de la peau — elle suit l'environnement autant que le corps. " +
      "Distincte de la température corporelle, jamais moyennée avec elle.",
  },

  // ── ECG : quatre intervalles, mesurés par le brassard et la montre ──
  // Ce sont des durées en millisecondes, pas des scores. Elles ne se comparent
  // qu'à elles-mêmes dans le temps ; un intervalle isolé ne dit rien.
  {
    key: "ecg_qrs_ms",
    label: "Intervalle QRS",
    unit: "ms",
    category: "cardio",
    agg: "last",
    decimals: 0,
    note: "Durée de dépolarisation ventriculaire, dérivée du tracé ECG.",
  },
  {
    key: "ecg_pr_ms",
    label: "Intervalle PR",
    unit: "ms",
    category: "cardio",
    agg: "last",
    decimals: 0,
    note: "Temps de conduction de l'oreillette au ventricule.",
  },
  {
    key: "ecg_qt_ms",
    label: "Intervalle QT",
    unit: "ms",
    category: "cardio",
    agg: "last",
    decimals: 0,
    note: "Dépend de la fréquence cardiaque — c'est le QTc qui se lit dans le temps.",
  },
  {
    key: "ecg_qtc_ms",
    label: "Intervalle QTc",
    unit: "ms",
    category: "cardio",
    agg: "last",
    decimals: 0,
    note: "QT corrigé de la fréquence cardiaque. C'est celui-ci qui se suit d'une fois à l'autre.",
  },

  // ── Santé nerveuse : trois mesures du même appareil, échelles distinctes ──
  {
    key: "nerve_health_feet",
    label: "Santé nerveuse (pieds)",
    unit: "",
    category: "corps",
    agg: "last",
    decimals: 1,
    note: "Conductance à deux électrodes aux pieds. Score de l'appareil, sans unité.",
  },
  {
    key: "nerve_response_score",
    label: "Réponse nerveuse",
    unit: "",
    category: "corps",
    agg: "last",
    decimals: 1,
    note: "Score de l'appareil, sans unité — il ne se compare qu'à lui-même.",
  },
  {
    key: "skin_conductance",
    label: "Conductance cutanée",
    unit: "µS",
    category: "corps",
    agg: "last",
    decimals: 1,
    note: "Conductance électrochimique de la peau (ESC), mesure brute derrière les deux scores.",
  },
  { key: "diet_fat_poly", hk: "DietaryFatPolyunsaturated", label: "Gras polyinsaturés", unit: "g", category: "nutrition", agg: "sum", decimals: 1 },
  { key: "diet_fat_mono", hk: "DietaryFatMonounsaturated", label: "Gras monoinsaturés", unit: "g", category: "nutrition", agg: "sum", decimals: 1 },
  { key: "alcohol_drinks", hk: "NumberOfAlcoholicBeverages", label: "Boissons alcoolisées", unit: "", category: "nutrition", agg: "sum", decimals: 0 },

  // Micronutriments — l'unité canonique est celle des apports de référence :
  // milligrammes pour les uns, microgrammes pour les autres. Les conversions
  // g/mg/µg du tableau couvrent tout export, quel que soit son réglage.
  { key: "diet_thiamin", hk: "DietaryThiamin", label: "Thiamine (B1)", unit: "mg", category: "nutrition", agg: "sum", decimals: 2 },
  { key: "diet_riboflavin", hk: "DietaryRiboflavin", label: "Riboflavine (B2)", unit: "mg", category: "nutrition", agg: "sum", decimals: 2 },
  { key: "diet_niacin", hk: "DietaryNiacin", label: "Niacine (B3)", unit: "mg", category: "nutrition", agg: "sum", decimals: 1 },
  { key: "diet_pantothenic", hk: "DietaryPantothenicAcid", label: "Acide pantothénique (B5)", unit: "mg", category: "nutrition", agg: "sum", decimals: 1 },
  { key: "diet_vitamin_b6", hk: "DietaryVitaminB6", label: "Vitamine B6", unit: "mg", category: "nutrition", agg: "sum", decimals: 2 },
  { key: "diet_biotin", hk: "DietaryBiotin", label: "Biotine (B8)", unit: "µg", category: "nutrition", agg: "sum", decimals: 0 },
  { key: "diet_folate", hk: "DietaryFolate", label: "Folate (B9)", unit: "µg", category: "nutrition", agg: "sum", decimals: 0 },
  { key: "diet_vitamin_b12", hk: "DietaryVitaminB12", label: "Vitamine B12", unit: "µg", category: "nutrition", agg: "sum", decimals: 2 },
  { key: "diet_vitamin_a", hk: "DietaryVitaminA", label: "Vitamine A", unit: "µg", category: "nutrition", agg: "sum", decimals: 0 },
  { key: "diet_vitamin_e", hk: "DietaryVitaminE", label: "Vitamine E", unit: "mg", category: "nutrition", agg: "sum", decimals: 1 },
  { key: "diet_vitamin_k", hk: "DietaryVitaminK", label: "Vitamine K", unit: "µg", category: "nutrition", agg: "sum", decimals: 0 },
  { key: "diet_phosphorus", hk: "DietaryPhosphorus", label: "Phosphore", unit: "mg", category: "nutrition", agg: "sum", decimals: 0 },
  { key: "diet_chloride", hk: "DietaryChloride", label: "Chlorure", unit: "mg", category: "nutrition", agg: "sum", decimals: 0 },
  { key: "diet_copper", hk: "DietaryCopper", label: "Cuivre", unit: "mg", category: "nutrition", agg: "sum", decimals: 2 },
  { key: "diet_manganese", hk: "DietaryManganese", label: "Manganèse", unit: "mg", category: "nutrition", agg: "sum", decimals: 2 },
  { key: "diet_selenium", hk: "DietarySelenium", label: "Sélénium", unit: "µg", category: "nutrition", agg: "sum", decimals: 0 },
  { key: "diet_iodine", hk: "DietaryIodine", label: "Iode", unit: "µg", category: "nutrition", agg: "sum", decimals: 0 },
  { key: "diet_chromium", hk: "DietaryChromium", label: "Chrome", unit: "µg", category: "nutrition", agg: "sum", decimals: 0 },
  { key: "diet_molybdenum", hk: "DietaryMolybdenum", label: "Molybdène", unit: "µg", category: "nutrition", agg: "sum", decimals: 0 },

];

/**
 * Un même type HealthKit peut alimenter plusieurs mesures — la FC donne à la
 * fois une moyenne et un maximum quotidiens.
 */
const BY_HK = new Map<string, Metric[]>();
for (const m of METRICS) {
  if (!m.hk) continue;
  const list = BY_HK.get(m.hk) ?? [];
  list.push(m);
  BY_HK.set(m.hk, list);
}

export const METRIC_BY_KEY = new Map(METRICS.map((m) => [m.key, m]));

export function stripPrefix(type: string): string {
  return type
    .replace("HKQuantityTypeIdentifier", "")
    .replace("HKCategoryTypeIdentifier", "")
    .replace("HKDataTypeIdentifier", "");
}

export function metricsFor(type: string): Metric[] {
  return BY_HK.get(stripPrefix(type)) ?? [];
}

// ─────────────────────────────────────────────────────────────
// Normalisation des unités
// ─────────────────────────────────────────────────────────────

/**
 * L'unité d'un export dépend des réglages de l'iPhone : un export américain
 * écrit des miles, des livres et des degrés Fahrenheit. Lire la valeur sans
 * regarder l'attribut `unit` donnerait des distances trois fois trop courtes
 * et des poids deux fois trop lourds, sans qu'aucune erreur ne se déclenche.
 */
const CONVERSIONS: Record<string, Record<string, number>> = {
  km: { km: 1, m: 0.001, mi: 1.609344, ft: 0.0003048, yd: 0.0009144 },
  m: { m: 1, km: 1000, cm: 0.01, ft: 0.3048, in: 0.0254, yd: 0.9144 },
  cm: { cm: 1, m: 100, mm: 0.1, in: 2.54, ft: 30.48 },
  kg: { kg: 1, g: 0.001, lb: 0.45359237, st: 6.35029318 },
  kcal: { kcal: 1, Cal: 1, kJ: 0.2390057361, J: 0.0002390057361 },
  mL: { mL: 1, L: 1000, "fl_oz_us": 29.5735295625, cup_us: 236.5882365 },
  L: { L: 1, l: 1, mL: 0.001 },
  g: { g: 1, mg: 0.001, kg: 1000, µg: 0.000001, mcg: 0.000001 },
  mg: { mg: 1, g: 1000, µg: 0.001, mcg: 0.001 },
  µg: { "µg": 1, mcg: 1, mg: 1000, g: 1_000_000, IU: 0.025 },
  // Apple écrit `km/hr` et `mi/hr`, pas `km/h` ni `mph`. Sans ces variantes,
  // deux cents jours de vitesse de marche sont écartés — c'est exactement ce
  // qui s'est produit au premier essai.
  "km/h": { "km/h": 1, "km/hr": 1, "m/s": 3.6, mph: 1.609344, "mi/hr": 1.609344 },
  "m/s": { "m/s": 1, "km/h": 1 / 3.6, "km/hr": 1 / 3.6, mph: 0.44704, "mi/hr": 0.44704 },
  min: { min: 1, s: 1 / 60, sec: 1 / 60, hr: 60, h: 60, hour: 60 },
  ms: { ms: 1, s: 1000, sec: 1000 },
  W: { W: 1, kW: 1000 },
};

/** Fahrenheit n'est pas un facteur multiplicatif — il a son propre chemin. */
function celsius(value: number, unit: string): number | null {
  const u = unit.toLowerCase();
  if (u.includes("f")) return ((value - 32) * 5) / 9;
  if (u.includes("k") && !u.includes("c")) return value - 273.15;
  return value;
}

export function normalizeUnit(
  value: number,
  rawUnit: string | null,
  canonical: string,
): number | null {
  if (canonical === "°C") return celsius(value, rawUnit ?? "degC");

  // Unités sans dimension ou déjà bonnes : rien à convertir.
  if (canonical === "" || rawUnit == null || rawUnit === "") return value;

  const unit = rawUnit.replace("count/min", "bpm").replace(/\s/g, "");
  if (unit === canonical) return value;

  const table = CONVERSIONS[canonical];
  if (!table) return value; // bpm, %, pas, dB… : aucune conversion connue

  const factor = table[unit];
  // Une unité qu'on ne sait pas convertir se signale plutôt que de passer
  // pour une valeur juste.
  return factor == null ? null : value * factor;
}
