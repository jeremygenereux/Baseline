/**
 * Types et catalogue du profil, sans dépendance serveur.
 *
 * Séparés de `lib/data/profile.ts`, qui porte `server-only` : les formulaires
 * sont des composants clients et ne doivent pas tirer la couche d'accès aux
 * données — donc la clé `service_role` — dans leur bundle.
 */

import type { UnitPreferences } from "@/lib/units";
import type { ActivityLevel } from "@/lib/rules/suggestions";

export interface Profile {
  id: string | null;
  fullName: string;
  dob: string | null;
  heightCm: number | null;
  sex: string | null;
  bloodType: string | null;
  email: string | null;
  phone: string | null;
  emergencyName: string | null;
  emergencyPhone: string | null;
  allergies: string | null;
  conditions: string | null;
  notes: string | null;
  avatarPath: string | null;
  // Repères physiologiques — modifiables, mais ce sont des mesures, pas des choix.
  hrMax: number | null;
  hrMaxIsDefault: boolean;
  hrRestBase: number | null;
  vt1Hr: number | null;
  z2CeilingHr: number | null;
  vo2maxLab: number | null;
  vo2maxLabAbs: number | null;
  vo2maxLabDate: string | null;
  habitualBedtime: string | null;
  /** Préférences d'AFFICHAGE. La base reste en SI. */
  units: UnitPreferences;
  activityLevel: ActivityLevel;
}

export interface Goal {
  id: string;
  metric: string;
  label: string;
  unit: string | null;
  targetMin: number | null;
  targetMax: number | null;
  active: boolean;
  notes: string | null;
  suggestedMin: number | null;
  suggestedMax: number | null;
  suggestionBasis: string | null;
}

export interface MeshRecord {
  id: string;
  capturedOn: string;
  storagePath: string;
  originalName: string | null;
  source: string;
  fileBytes: number | null;
  vertexCount: number | null;
  faceCount: number | null;
  heightM: number | null;
  widthM: number | null;
  depthM: number | null;
  notes: string | null;
}

/**
 * Métriques proposées par défaut dans l'écran Objectifs. Les identifiants sont
 * ceux que le moteur de règles interroge : renommer une clé casse une règle.
 */
export const GOAL_CATALOG = [
  { metric: "weight_kg", label: "Poids", unit: "kg", hint: "Couloir cible — alimente la règle WEIGHT_DRIFT (§4.2)." },
  { metric: "kcal", label: "Calories", unit: "kcal", hint: "Apport quotidien visé." },
  { metric: "protein_g_per_kg", label: "Protéines", unit: "g/kg", hint: "Plateau des bénéfices à ~1,62 g/kg (Morton et coll., 2018)." },
  { metric: "carbs_g", label: "Glucides", unit: "g", hint: null },
  { metric: "fat_g", label: "Lipides", unit: "g", hint: null },
  { metric: "steps", label: "Pas", unit: "pas", hint: "Sert au point « pas » de l'adhérence (§3.7)." },
  { metric: "sleep_min", label: "Sommeil", unit: "min", hint: "Sert au point « sommeil » de l'adhérence." },
  { metric: "sessions_per_week", label: "Séances", unit: "/ sem.", hint: "Affiché sur l'écran Aujourd'hui." },
  { metric: "vo2max_rel", label: "VO₂max relatif", unit: "mL/kg/min", hint: "Cible pré-saison de la composante aérobie du HRI." },
  { metric: "body_fat_pct", label: "Masse grasse", unit: "%", hint: null },
] as const;
