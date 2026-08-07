/**
 * BASELINE — conversion des mesures Withings (v0.2)
 *
 * L'API rend des groupes de mesures horodatés. Deux pièges y sont mortels, et
 * les deux produisent des données fausses d'apparence parfaitement normale :
 *
 * 1. **`category = 2` n'est pas une mesure, c'est un objectif.** Withings range
 *    le poids cible dans le même flux que les pesées. Les importer ensemble
 *    ferait apparaître un « poids » que la balance n'a jamais lu.
 *
 * 2. **`attrib = 1` veut dire « la balance ne sait pas qui c'était ».** Sur un
 *    pèse-personne partagé, cette mesure peut appartenir à quelqu'un d'autre.
 *    On l'écarte et on le dit, plutôt que de l'attribuer par défaut.
 *
 * La valeur réelle vaut `value × 10^unit` — l'API transmet des entiers pour
 * éviter les flottants.
 *
 * Fonctions pures, testées.
 */

/** Groupe de mesures, tel que `getmeas` le rend. */
export interface MeasureGroup {
  grpid: number;
  /** Provenance et certitude d'attribution. */
  attrib: number;
  /** Horodatage Unix, en secondes. */
  date: number;
  /** 1 = mesure réelle, 2 = objectif de l'utilisateur. */
  category: number;
  measures: { value: number; type: number; unit: number }[];
}

/**
 * Attributions ambiguës.
 *
 * `1` : la balance a capté quelqu'un, sans certitude que ce soit cet
 * utilisateur. `4` : saisie faite à la création du compte, souvent approximative.
 */
export const AMBIGUOUS_ATTRIB = new Set([1, 4]);

/** Type de mesure Withings → clé du catalogue BaseLine. */
export const MEASURE_TYPES: Record<number, string> = {
  1: "body_mass",
  5: "lean_mass",
  6: "body_fat_pct",
  8: "fat_mass",
  9: "bp_diastolic",
  10: "bp_systolic",
  // Relevé debout pendant la pesée : ce n'est pas une FC de repos, et les
  // confondre fausserait la composante récupération du HRI.
  11: "scale_pulse",
  54: "spo2",
  71: "body_temp",
  76: "muscle_mass",
  77: "hydration_kg",
  88: "bone_mass",
  91: "pulse_wave_velocity",
  73: "skin_temp",
  123: "vo2max",

  // ECG — quatre durées en millisecondes.
  135: "ecg_qrs_ms",
  136: "ecg_pr_ms",
  137: "ecg_qt_ms",
  138: "ecg_qtc_ms",

  // Santé nerveuse — deux scores et la mesure brute qui les produit.
  167: "nerve_health_feet",
  196: "nerve_response_score",
  229: "skin_conductance",

  155: "vascular_age",
  168: "extracellular_water",
  169: "intracellular_water",
  170: "visceral_fat",
  226: "basal_metabolic_rate",
  227: "metabolic_age",
};

/**
 * Ce qu'on refuse délibérément de lire, et pourquoi.
 *
 * Trois raisons distinctes, aucune n'étant « on n'a pas eu le temps » :
 *
 * - **Le segmentaire** (173-175) arrive **cinq fois par séance**, un segment
 *   chacune. L'écraser dans une valeur quotidienne ne garderait que le dernier
 *   segment sous un nom prétendant décrire le corps entier.
 * - **Les résultats de fibrillation** (130, 139) sont des codes, pas des
 *   nombres sur une échelle. Les stocker comme une série tracerait une courbe
 *   entre « rien détecté » et « non concluant ».
 * - **Ce qui a déjà sa place ailleurs** : la taille est une constante du
 *   profil, pas une série quotidienne ; la température générique (12) ferait
 *   double emploi avec la corporelle (71) et la cutanée (73), qui disent
 *   laquelle est laquelle.
 */
export const DELIBERATELY_UNMAPPED: Record<number, string> = {
  4: "taille — constante du profil, pas une mesure quotidienne",
  12: "température générique — 71 et 73 disent laquelle est laquelle",
  130: "fibrillation auriculaire (ECG) — un code, pas une valeur sur une échelle",
  139: "fibrillation auriculaire (PPG) — idem",
  173: "masse maigre segmentaire — cinq valeurs par séance, un segment chacune",
  174: "masse grasse segmentaire — idem",
  175: "masse musculaire segmentaire — idem",
};

export interface DailyMeasure {
  day: string;
  metric: string;
  value: number;
  /** Horodatage de la mesure retenue — sert à départager deux pesées du jour. */
  at: number;
}

export interface ConversionResult {
  measures: DailyMeasure[];
  /** Groupes écartés, avec leur motif — affiché, jamais tu. */
  skipped: { reason: string; count: number }[];
  /**
   * Types rencontrés mais absents du catalogue, **avec un échantillon**.
   *
   * Deviner qu'un code vaut « graisse viscérale » plutôt qu'« âge vasculaire »
   * écrirait une valeur sous un mauvais nom — le mensonge silencieux que ce
   * projet refuse. On rapporte donc la preuve : le code, combien de fois il
   * apparaît, et la dernière valeur lue. C'est identifiable dans l'app Withings.
   *
   * Deux codes restent inconnus à ce jour : **197 et 198**. Ils apparaissent
   * dans les données sans figurer dans la table officielle des `meastype`.
   * Indice relevé sur les données réelles : 196, 197 et 198 arrivent ensemble,
   * huit fois chacun, avec des valeurs voisines (76,6 · 75,8 · 76,2). Trois
   * scores de la même famille, dont un seul — 196, le NRS — est nommé.
   */
  unknownTypes: { type: number; count: number; sample: number; lastDay: string }[];
  /**
   * Écartés en connaissance de cause, à distinguer des inconnus.
   *
   * Confondre les deux ferait réapparaître à chaque synchronisation, sous
   * « aide-moi à identifier ça », des codes qu'on a déjà identifiés et décidé
   * de ne pas lire. Un écran qui redemande ce qu'on lui a déjà répondu finit
   * par n'être plus lu du tout.
   */
  excludedTypes: {
    type: number;
    reason: string;
    count: number;
    /**
     * Les valeurs du dernier groupe où le code apparaît, **dans l'ordre rendu
     * par l'API**.
     *
     * C'est la preuve qui permettra de lever l'exclusion du segmentaire :
     * l'API répète le même code une fois par segment sans dire lequel, mais
     * cinq valeurs ordonnées se reconnaissent — un tronc pèse sept fois un
     * bras. Comparées aux segments déjà saisis à la main, elles donnent
     * l'ordre. C'est la méthode qui a identifié les cinq premiers codes.
     */
    samples: number[];
  }[];
}

/**
 * Le jour civil d'un horodatage, dans le fuseau demandé.
 *
 * Une pesée du matin à 7 h 02 heure de Montréal tombe le 11 h 02 UTC : lire la
 * date en UTC la placerait au bon jour ici, mais une pesée de 21 h la
 * placerait au lendemain. Le fuseau vient de la réponse de l'API.
 */
export function civilDay(unixSeconds: number, timeZone: string): string {
  return new Date(unixSeconds * 1000).toLocaleDateString("en-CA", { timeZone });
}

export function convertGroups(
  groups: MeasureGroup[],
  timeZone: string,
): ConversionResult {
  const byKey = new Map<string, DailyMeasure>();
  const skipped = new Map<string, number>();
  const unknown = new Map<number, { count: number; sample: number; lastDay: string }>();
  const excluded = new Map<number, { count: number; samples: number[] }>();

  const lastGroupOf = new Map<number, number>();

  const skip = (reason: string) => skipped.set(reason, (skipped.get(reason) ?? 0) + 1);

  for (const group of groups) {
    if (group.category !== 1) {
      skip("objectif de l'utilisateur, pas une mesure");
      continue;
    }
    if (AMBIGUOUS_ATTRIB.has(group.attrib)) {
      skip("attribution incertaine — la balance ne sait pas qui c'était");
      continue;
    }

    const day = civilDay(group.date, timeZone);

    for (const m of group.measures) {
      const metric = MEASURE_TYPES[m.type];
      if (!metric) {
        // Écarté volontairement ≠ non identifié. Le second appelle une réponse
        // de l'utilisateur, le premier est déjà tranché.
        if (DELIBERATELY_UNMAPPED[m.type]) {
          const seen = excluded.get(m.type);
          // Les valeurs d'un même groupe s'accumulent ; un nouveau groupe
          // repart de zéro, pour garder un jeu cohérent plutôt qu'un mélange
          // de séances.
          const sameGroup = seen && lastGroupOf.get(m.type) === group.grpid;
          excluded.set(m.type, {
            count: (seen?.count ?? 0) + 1,
            samples: sameGroup
              ? [...seen!.samples, m.value * Math.pow(10, m.unit)]
              : [m.value * Math.pow(10, m.unit)],
          });
          lastGroupOf.set(m.type, group.grpid);
          continue;
        }
        const seen = unknown.get(m.type);
        unknown.set(m.type, {
          count: (seen?.count ?? 0) + 1,
          sample: m.value * Math.pow(10, m.unit),
          lastDay: day,
        });
        continue;
      }

      const value = m.value * Math.pow(10, m.unit);
      if (!Number.isFinite(value)) continue;

      // Plusieurs pesées le même jour : la plus récente fait foi, comme pour
      // l'import Apple. Une moyenne mêlerait avant et après le petit-déjeuner.
      const key = `${day}|${metric}`;
      const existing = byKey.get(key);
      if (!existing || group.date > existing.at) {
        byKey.set(key, { day, metric, value, at: group.date });
      }
    }
  }

  return {
    measures: [...byKey.values()].sort(
      (a, b) => a.day.localeCompare(b.day) || a.metric.localeCompare(b.metric),
    ),
    skipped: [...skipped.entries()].map(([reason, count]) => ({ reason, count })),
    unknownTypes: [...unknown.entries()]
      .map(([type, v]) => ({ type, ...v }))
      .sort((a, b) => b.count - a.count),
    excludedTypes: [...excluded.entries()]
      .map(([type, v]) => ({ type, reason: DELIBERATELY_UNMAPPED[type], ...v }))
      .sort((a, b) => a.type - b.type),
  };
}

/** Décimales de stockage, par mesure — évite d'écrire 74,30000000000001. */
export function roundFor(metric: string, value: number): number {
  const decimals =
    metric === "bp_systolic" || metric === "bp_diastolic" || metric === "scale_pulse"
      ? 0
      : 2;
  return Number(value.toFixed(decimals));
}
