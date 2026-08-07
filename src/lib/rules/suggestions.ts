/**
 * BASELINE — valeurs suggérées pour les objectifs.
 *
 * Une suggestion n'est pas une cible. Elle donne un point de départ chiffré et
 * **dit d'où il vient** : sans la formule et ses hypothèses affichées, un
 * nombre rond a l'autorité d'une mesure alors qu'il n'en est pas une.
 *
 * Fonctions pures, testées.
 */

export type ActivityLevel =
  | "sedentary"
  | "light"
  | "moderate"
  | "active"
  | "very_active";

/** Facteurs d'activité usuels appliqués au métabolisme de repos. */
export const ACTIVITY_FACTORS: Record<ActivityLevel, { factor: number; label: string }> = {
  sedentary: { factor: 1.2, label: "Sédentaire" },
  light: { factor: 1.375, label: "Léger — 1 à 3 séances / sem." },
  moderate: { factor: 1.55, label: "Modéré — 3 à 5 séances / sem." },
  active: { factor: 1.725, label: "Actif — 6 à 7 séances / sem." },
  very_active: { factor: 1.9, label: "Très actif — deux fois par jour" },
};

export interface SuggestionInput {
  weightKg: number | null;
  heightCm: number | null;
  ageYears: number | null;
  sex: string | null;
  activity: ActivityLevel;
  /** Masse maigre mesurée, si disponible : elle donne une meilleure estimation. */
  leanMassKg?: number | null;
}

export interface Suggestion {
  metric: string;
  min: number | null;
  max: number | null;
  /** Formule et hypothèses, affichées avec le chiffre. */
  basis: string;
  /** Ce qui manque pour pouvoir suggérer. */
  missing?: string;
}

/**
 * Métabolisme de repos.
 *
 * Katch-McArdle si la masse maigre est connue — elle ne dépend ni de l'âge ni
 * du sexe, donc elle est plus juste chez quelqu'un dont on mesure la
 * composition. Mifflin-St Jeor sinon.
 */
export function restingEnergyKcal(input: SuggestionInput): { kcal: number; basis: string } | null {
  if (input.leanMassKg != null && input.leanMassKg > 0) {
    return {
      kcal: 370 + 21.6 * input.leanMassKg,
      basis: `Katch-McArdle sur ${input.leanMassKg.toFixed(1).replace(".", ",")} kg de masse maigre`,
    };
  }

  const { weightKg, heightCm, ageYears, sex } = input;
  if (weightKg == null || heightCm == null || ageYears == null) return null;

  const base = 10 * weightKg + 6.25 * heightCm - 5 * ageYears;
  const offset = sex === "F" ? -161 : 5;
  return {
    kcal: base + offset,
    basis: `Mifflin-St Jeor (${weightKg.toFixed(1).replace(".", ",")} kg, ${heightCm} cm, ${ageYears} ans)`,
  };
}

/** Dépense quotidienne estimée : métabolisme de repos × facteur d'activité. */
export function suggestEnergy(input: SuggestionInput): Suggestion {
  const resting = restingEnergyKcal(input);
  if (!resting) {
    return {
      metric: "kcal",
      min: null,
      max: null,
      basis: "",
      missing: "poids, taille et date de naissance",
    };
  }

  const { factor, label } = ACTIVITY_FACTORS[input.activity];
  const tdee = resting.kcal * factor;

  // Un couloir de ±5 % : viser une valeur unique au kcal près serait feindre
  // une précision que la formule n'a pas.
  return {
    metric: "kcal",
    min: Math.round((tdee * 0.95) / 10) * 10,
    max: Math.round((tdee * 1.05) / 10) * 10,
    basis: `${resting.basis} × ${factor.toString().replace(".", ",")} (${label}) — ±5 %`,
  };
}

/**
 * Protéines : 1,6 à 2,2 g/kg. Le plateau des bénéfices sur l'hypertrophie est
 * à ~1,62 g/kg (Morton et coll., 2018) ; la borne haute couvre le déficit
 * énergétique, où le besoin monte.
 */
export function suggestProtein(): Suggestion {
  return {
    metric: "protein_g_per_kg",
    min: 1.6,
    max: 2.2,
    basis:
      "Plateau des bénéfices à ~1,62 g/kg (Morton et coll., 2018) ; borne haute pour les phases de déficit",
  };
}

/**
 * Poids : un couloir de ±1,5 % autour du poids actuel, faute de mieux.
 *
 * Aucune formule ne connaît ta cible — celle-ci est une décision, pas un
 * calcul. La suggestion sert seulement à ne pas partir d'une page blanche.
 */
export function suggestWeight(input: SuggestionInput): Suggestion {
  if (input.weightKg == null) {
    return { metric: "weight_kg", min: null, max: null, basis: "", missing: "un scan corporel" };
  }
  return {
    metric: "weight_kg",
    min: Math.round(input.weightKg * 0.985 * 10) / 10,
    max: Math.round(input.weightKg * 1.015 * 10) / 10,
    basis:
      "±1,5 % autour du poids actuel — un couloir de maintien, pas un objectif. À remplacer par ta décision.",
  };
}

/** Hydratation : ~35 mL par kilogramme, majoré les jours d'entraînement. */
export function suggestHydration(input: SuggestionInput): Suggestion {
  if (input.weightKg == null) {
    return { metric: "hydration_ml", min: null, max: null, basis: "", missing: "un poids" };
  }
  return {
    metric: "hydration_ml",
    min: Math.round((input.weightKg * 35) / 50) * 50,
    max: Math.round((input.weightKg * 45) / 50) * 50,
    basis: "35 à 45 mL/kg — borne haute les jours d'entraînement ou de sauna",
  };
}

export function suggestAll(input: SuggestionInput): Suggestion[] {
  return [
    suggestWeight(input),
    suggestEnergy(input),
    suggestProtein(),
    suggestHydration(input),
  ];
}
