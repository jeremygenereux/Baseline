/**
 * BASELINE — registre des mesures : une seule vérité par grandeur (v0.3)
 *
 * Le problème que ce module résout : la même mesure existait dans trois tables,
 * et chaque écran en lisait une différente. `/corps` lisait `body_scan` et
 * annonçait « aucun scan » pendant que `/sante` lisait `health_daily` et
 * montrait neuf ans de poids. Même grandeur, deux écrans, deux réponses.
 *
 * L'invariant qui règle ça, et qui tient désormais par construction :
 *
 *   **`health_daily` est écrite par les machines et jamais par un humain.
 *   `vitals_daily`, `nutrition_daily`, `body_scan` sont écrites par un humain
 *   et jamais par une machine.**
 *
 * Un import ne peut plus écraser une saisie parce qu'il n'écrit pas dans cette
 * table — c'est la différence entre une serrure et une note sur la porte.
 *
 * Chaque clé logique déclare une **liste ordonnée de sources : l'ordre est la
 * priorité**. La première source qui a une valeur ce jour-là gagne.
 *
 * Ce module est volontairement dépourvu de `server-only` : la cascade décide
 * quel chiffre tu vois quand deux appareils ne sont pas d'accord, et une
 * décision pareille se teste.
 */

import { METRIC_BY_KEY, METRICS, type Metric } from "@/lib/health-import/catalog";

/**
 * D'où vient un point, du plus fiable au moins fiable.
 *
 * `manuel` est en tête parce qu'une valeur tapée à la main est une décision :
 * elle corrige sciemment ce qu'un appareil a rapporté.
 */
export type Origin = "manuel" | "withings" | "zozo" | "apple" | "derive";

export const ORIGIN_RANK: Record<Origin, number> = {
  manuel: 0,
  withings: 1,
  apple: 2,
  // Le poids du CSV ZOZO est recopié dans l'app et son gras est une
  // estimation visuelle : dernier recours quand rien d'autre n'existe ce
  // jour-là. Ce que ZOZO apporte vraiment, ce sont les circonférences — et
  // elles ont leur propre cascade dans `data/body.ts`.
  zozo: 3,
  derive: 4,
};

export const ORIGIN_LABEL: Record<Origin, string> = {
  manuel: "saisi à la main",
  withings: "Withings",
  zozo: "ZOZO Fit",
  apple: "Apple Santé",
  derive: "calculé",
};

/** Les tables interrogeables, et leur colonne de date. */
export const TABLES = {
  health_daily: { dateColumn: "measured_on", shape: "long" },
  vitals_daily: { dateColumn: "measured_on", shape: "wide" },
  nutrition_daily: { dateColumn: "measured_on", shape: "wide" },
  sleep_night: { dateColumn: "night_on", shape: "wide" },
  body_scan: { dateColumn: "measured_at", shape: "wide" },
  wellbeing_entry: { dateColumn: "measured_on", shape: "wide" },
  zozo_scan: { dateColumn: "measured_at", shape: "wide" },
} as const;

export type TableName = keyof typeof TABLES;

/**
 * Une source possible pour une clé logique.
 *
 * `long` = table clé-valeur (`health_daily`), on filtre sur `metric`.
 * `wide` = table à colonnes fixes, on lit une colonne.
 */
export type MetricSource =
  | { table: "health_daily"; metric: string; origin: Origin }
  | { table: Exclude<TableName, "health_daily">; column: string; origin: Origin };

export interface MetricEntry {
  /** Clé logique, stable, utilisée par tous les écrans. */
  key: string;
  /** Clé du catalogue Apple, quand la mesure y figure. */
  catalog?: string;
  /** Redéclarés seulement pour les clés hors catalogue. */
  label?: string;
  unit?: string;
  decimals?: number;
  /** Ordonnée : la première source qui répond gagne. */
  sources: MetricSource[];
}

/**
 * Le cas général : une mesure du catalogue, écrite par les machines seules.
 *
 * Les soixante-dix mesures d'Apple et de Withings passent par là. Seule une
 * poignée mérite une cascade explicite, plus bas.
 */
function machineOnly(catalogKey: string): MetricEntry {
  return {
    key: catalogKey,
    catalog: catalogKey,
    sources: [{ table: "health_daily", metric: catalogKey, origin: "apple" }],
  };
}

/**
 * Les cascades explicites — les seules clés où un humain peut contredire un
 * appareil, plus celles qui vivent hors du catalogue Apple.
 */
const OVERRIDES: MetricEntry[] = [
  // ── Composition : la balance manuelle prime sur l'agrégat importé ──
  {
    key: "weight_kg",
    catalog: "body_mass",
    sources: [
      { table: "body_scan", column: "weight_kg", origin: "manuel" },
      { table: "health_daily", metric: "body_mass", origin: "apple" },
      { table: "zozo_scan", column: "weight_kg", origin: "zozo" },
    ],
  },
  {
    key: "body_fat_pct",
    catalog: "body_fat_pct",
    sources: [
      { table: "body_scan", column: "fat_pct", origin: "manuel" },
      { table: "health_daily", metric: "body_fat_pct", origin: "apple" },
      { table: "zozo_scan", column: "body_fat_pct", origin: "zozo" },
    ],
  },
  {
    key: "fat_mass_kg",
    catalog: "fat_mass",
    sources: [
      { table: "body_scan", column: "fat_mass_kg", origin: "manuel" },
      { table: "health_daily", metric: "fat_mass", origin: "apple" },
    ],
  },
  {
    key: "muscle_mass_kg",
    catalog: "muscle_mass",
    sources: [
      { table: "body_scan", column: "muscle_mass_kg", origin: "manuel" },
      { table: "health_daily", metric: "muscle_mass", origin: "apple" },
    ],
  },
  {
    key: "bone_mass_kg",
    catalog: "bone_mass",
    sources: [
      { table: "body_scan", column: "bone_mass_kg", origin: "manuel" },
      { table: "health_daily", metric: "bone_mass", origin: "apple" },
    ],
  },
  {
    key: "lean_mass_kg",
    catalog: "lean_mass",
    sources: [{ table: "health_daily", metric: "lean_mass", origin: "apple" }],
  },

  // ── Vitaux corrigeables à la main ──
  {
    key: "resting_hr",
    catalog: "resting_hr",
    sources: [
      { table: "vitals_daily", column: "rhr", origin: "manuel" },
      { table: "health_daily", metric: "resting_hr", origin: "apple" },
    ],
  },
  {
    key: "hrv_sdnn",
    catalog: "hrv_sdnn",
    sources: [
      { table: "vitals_daily", column: "hrv_sdnn", origin: "manuel" },
      { table: "health_daily", metric: "hrv_sdnn", origin: "apple" },
    ],
  },
  /**
   * La RMSSD n'a pas d'équivalent Apple — c'est justement le point.
   *
   * Apple ne mesure que la SDNN. Une clé unique qui mélangerait les deux
   * réintroduirait le défaut que la migration `20260805090000` a corrigé :
   * ce sont deux grandeurs, sur deux échelles. `chooseHrvSeries` arbitre.
   */
  {
    key: "hrv_rmssd",
    label: "VFC (RMSSD)",
    unit: "ms",
    decimals: 1,
    sources: [{ table: "vitals_daily", column: "hrv_rmssd", origin: "manuel" }],
  },
  {
    key: "spo2",
    catalog: "spo2",
    sources: [
      { table: "vitals_daily", column: "spo2_pct", origin: "manuel" },
      { table: "health_daily", metric: "spo2", origin: "apple" },
    ],
  },
  {
    key: "respiratory_rate",
    catalog: "respiratory_rate",
    sources: [
      { table: "vitals_daily", column: "respiratory_rate", origin: "manuel" },
      { table: "health_daily", metric: "respiratory_rate", origin: "apple" },
    ],
  },
  {
    key: "bp_systolic",
    catalog: "bp_systolic",
    sources: [
      { table: "vitals_daily", column: "bp_systolic", origin: "manuel" },
      { table: "health_daily", metric: "bp_systolic", origin: "apple" },
    ],
  },
  {
    key: "bp_diastolic",
    catalog: "bp_diastolic",
    sources: [
      { table: "vitals_daily", column: "bp_diastolic", origin: "manuel" },
      { table: "health_daily", metric: "bp_diastolic", origin: "apple" },
    ],
  },
  {
    key: "steps",
    catalog: "steps",
    sources: [
      { table: "vitals_daily", column: "steps", origin: "manuel" },
      { table: "health_daily", metric: "steps", origin: "apple" },
    ],
  },

  // ── Nutrition ──
  {
    key: "diet_energy",
    catalog: "diet_energy",
    sources: [
      { table: "nutrition_daily", column: "kcal", origin: "manuel" },
      { table: "health_daily", metric: "diet_energy", origin: "apple" },
    ],
  },
  {
    key: "diet_protein",
    catalog: "diet_protein",
    sources: [
      { table: "nutrition_daily", column: "protein_g", origin: "manuel" },
      { table: "health_daily", metric: "diet_protein", origin: "apple" },
    ],
  },
  {
    key: "diet_carbs",
    catalog: "diet_carbs",
    sources: [
      { table: "nutrition_daily", column: "carbs_g", origin: "manuel" },
      { table: "health_daily", metric: "diet_carbs", origin: "apple" },
    ],
  },
  {
    key: "diet_fat",
    catalog: "diet_fat",
    sources: [
      { table: "nutrition_daily", column: "fat_g", origin: "manuel" },
      { table: "health_daily", metric: "diet_fat", origin: "apple" },
    ],
  },
  {
    key: "diet_water",
    catalog: "diet_water",
    sources: [
      { table: "vitals_daily", column: "hydration_ml", origin: "manuel" },
      { table: "health_daily", metric: "diet_water", origin: "apple" },
    ],
  },

  // ── Sommeil : `sleep_night` est la seule autorité ──
  // `vitals_daily.sleep_total_min` portait onze siestes de 1 à 73 minutes,
  // absentes de la table faisant foi. Les faire remonter tirerait la moyenne
  // nocturne vers le bas et fausserait le score du jour.
  {
    key: "sleep_total_min",
    label: "Durée de sommeil",
    unit: "min",
    decimals: 0,
    sources: [{ table: "sleep_night", column: "total_min", origin: "apple" }],
  },
  {
    key: "sleep_deep_min",
    label: "Sommeil profond",
    unit: "min",
    decimals: 0,
    sources: [{ table: "sleep_night", column: "deep_min", origin: "apple" }],
  },
  {
    key: "sleep_rem_min",
    label: "Sommeil paradoxal",
    unit: "min",
    decimals: 0,
    sources: [{ table: "sleep_night", column: "rem_min", origin: "apple" }],
  },
  {
    key: "sleep_core_min",
    label: "Sommeil léger",
    unit: "min",
    decimals: 0,
    sources: [{ table: "sleep_night", column: "core_min", origin: "apple" }],
  },
  {
    key: "sleep_awake_min",
    label: "Temps éveillé la nuit",
    unit: "min",
    decimals: 0,
    sources: [{ table: "sleep_night", column: "awake_min", origin: "apple" }],
  },
  {
    key: "sleep_bedtime_hour",
    label: "Heure du coucher",
    unit: "h",
    decimals: 2,
    sources: [{ table: "sleep_night", column: "bedtime_hour", origin: "apple" }],
  },
  {
    key: "who5_score",
    label: "Bien-être (WHO-5)",
    unit: "/100",
    decimals: 0,
    sources: [{ table: "wellbeing_entry", column: "who5_score", origin: "manuel" }],
  },
  {
    key: "sleep_wake_hour",
    label: "Heure du lever",
    unit: "h",
    decimals: 2,
    sources: [{ table: "sleep_night", column: "wake_hour", origin: "apple" }],
  },
];

const OVERRIDE_KEYS = new Set(OVERRIDES.map((o) => o.key));
/** Clés du catalogue déjà servies par une cascade, sous un autre nom logique. */
const CATALOG_CLAIMED = new Set(
  OVERRIDES.map((o) => o.catalog).filter((c): c is string => c != null),
);

export const REGISTRY: MetricEntry[] = [
  ...OVERRIDES,
  ...METRICS.filter((m) => !OVERRIDE_KEYS.has(m.key) && !CATALOG_CLAIMED.has(m.key)).map((m) =>
    machineOnly(m.key),
  ),
];

export const REGISTRY_BY_KEY = new Map(REGISTRY.map((e) => [e.key, e]));

export function entryFor(key: string): MetricEntry | null {
  return REGISTRY_BY_KEY.get(key) ?? null;
}

export interface Presentation {
  label: string;
  unit: string;
  decimals: number;
  metric: Metric | null;
}

/**
 * La présentation vient du catalogue, jamais du registre.
 *
 * Redéclarer un libellé ou une unité ici créerait un second registre qui
 * divergerait du premier — c'est exactement ce qui s'est produit avec
 * `CURATED_VITALS`, `GOAL_SERIES` et le type `Series`, trois vocabulaires pour
 * la même idée.
 */
export function presentationOf(key: string): Presentation | null {
  const entry = entryFor(key);
  if (!entry) return null;

  const metric = entry.catalog ? (METRIC_BY_KEY.get(entry.catalog) ?? null) : null;
  return {
    label: entry.label ?? metric?.label ?? key,
    unit: entry.unit ?? metric?.unit ?? "",
    decimals: entry.decimals ?? metric?.decimals ?? 1,
    metric,
  };
}

/** Les tables à interroger pour un lot de clés, chacune avec ce qu'il lui faut. */
export function sourcesByTable(keys: string[]): Map<TableName, MetricSource[]> {
  const out = new Map<TableName, MetricSource[]>();
  for (const key of keys) {
    for (const source of entryFor(key)?.sources ?? []) {
      const list = out.get(source.table) ?? [];
      list.push(source);
      out.set(source.table, list);
    }
  }
  return out;
}
