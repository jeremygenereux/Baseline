/**
 * BASELINE — les systèmes du corps (v0.3)
 *
 * La segmentation ne suit plus les écrans qui existaient, mais les **questions
 * qu'on se pose sur soi**. Chaque système regroupe tout ce qui le touche, quelle
 * que soit la source : les mesures d'Apple, celles de la balance Withings, les
 * tests de terrain — et **les corrélations qui le concernent**.
 *
 * C'est ce dernier point qui change tout. Les liens ne vivent plus dans une page
 * isolée qu'on ne visite jamais : un lien entre le coucher et la durée de
 * sommeil s'affiche dans Sommeil, à côté des mesures dont il parle.
 *
 * Fonctions pures, testées.
 */

import { CATEGORY_ORDER, METRICS, type Category } from "@/lib/health-import/catalog";
import { REGISTRY } from "@/lib/metrics/registry";
import type { Hypothesis } from "@/lib/rules/hypotheses";

export type SystemKey = "cardio" | "sommeil" | "corps" | "entrainement" | "dossier";

export interface SystemSection {
  /** Ancre dans la page. */
  id: string;
  label: string;
  hint: string;
}

export interface System {
  key: SystemKey;
  label: string;
  href: string;
  /** La question à laquelle le système répond, écrite en tête d'écran. */
  question: string;
  sections: SystemSection[];
  /** Familles d'hypothèses dont les résultats s'affichent ici. */
  families: Hypothesis["family"][];
}

/**
 * Où va chaque famille du catalogue Apple.
 *
 * L'environnement et le mental rejoignent le sommeil : la lumière du jour et
 * la respiration lente agissent sur le rythme circadien, pas sur autre chose.
 */
const CATEGORY_SYSTEM: Record<Category, SystemKey> = {
  cardio: "cardio",
  respiratoire: "cardio",
  sommeil: "sommeil",
  environnement: "sommeil",
  mental: "sommeil",
  corps: "corps",
  nutrition: "corps",
  activite: "entrainement",
  mobilite: "entrainement",
};

/**
 * Exceptions individuelles : une mesure dont la famille du catalogue ne dit pas
 * où elle se lit.
 *
 * La température au poignet est rangée « composition corporelle » par Apple,
 * mais elle est relevée *pendant le sommeil* et ne se lit qu'à côté des nuits —
 * c'est un marqueur précoce d'infection, pas une donnée de morphologie.
 */
const METRIC_SYSTEM_OVERRIDE: Record<string, SystemKey> = {
  wrist_temp: "sommeil",
  body_temp: "sommeil",
  // Une seule règle pour les trois températures : elles se lisent ensemble ou
  // pas du tout. Éparpillées sur deux écrans, on ne verrait jamais laquelle a
  // bougé.
  skin_temp: "sommeil",
};

/** Clés du registre qui n'ont pas de famille au catalogue. */
const EXTRA_METRICS: Record<SystemKey, string[]> = {
  cardio: ["hrv_rmssd"],
  sommeil: [
    "sleep_total_min",
    "sleep_deep_min",
    "sleep_rem_min",
    "sleep_core_min",
    "sleep_awake_min",
    "sleep_bedtime_hour",
    "sleep_wake_hour",
  ],
  corps: [],
  entrainement: [],
  dossier: [],
};

export const SYSTEMS: System[] = [
  {
    key: "cardio",
    label: "Cardio",
    href: "/cardio",
    question: "Comment bat mon cœur, et comment je respire",
    sections: [
      { id: "apercu", label: "Aperçu", hint: "Fréquence, variabilité, saturation" },
      { id: "capacite", label: "Capacité", hint: "VO₂max, zones de fréquence, seuils" },
      { id: "liens", label: "Liens", hint: "Ce qui bouge avec le cardio" },
    ],
    families: ["récupération"],
  },
  {
    key: "sommeil",
    label: "Sommeil",
    href: "/sommeil",
    question: "Comment je dors, et à quelle heure",
    sections: [
      { id: "nuits", label: "Nuits", hint: "Phases, régularité, dette" },
      { id: "apercu", label: "Mesures", hint: "Durée, température, lumière du jour" },
      { id: "liens", label: "Liens", hint: "Ce qui bouge avec le sommeil" },
    ],
    families: ["sommeil", "environnement"],
  },
  {
    key: "corps",
    label: "Corps",
    href: "/corps",
    question: "De quoi je suis fait, et ce que je mange",
    sections: [
      { id: "composition", label: "Composition", hint: "Poids, masses, segmentaire" },
      { id: "circonferences", label: "Circonférences", hint: "13 sites, scans ZOZO" },
      { id: "apercu", label: "Mesures", hint: "Tout ce que la balance et l'assiette donnent" },
      { id: "liens", label: "Liens", hint: "Ce qui bouge avec la composition" },
    ],
    families: ["nutrition"],
  },
  {
    key: "entrainement",
    label: "Entraînement",
    href: "/entrainement",
    question: "Ce que je fais, et ce que ça me coûte",
    sections: [
      { id: "seances", label: "Séances", hint: "Ce que la montre a enregistré" },
      { id: "force", label: "Force", hint: "IMTP, adducteurs, asymétries" },
      { id: "hockey", label: "Hockey", hint: "Matchs, présences, saisons" },
      { id: "recuperation", label: "Récupération", hint: "Sauna, spa, lumière rouge" },
      { id: "liens", label: "Liens", hint: "Ce qui bouge avec la charge" },
    ],
    families: ["charge"],
  },
  {
    key: "dossier",
    label: "Dossier",
    href: "/dossier",
    question: "Ce qui est écrit sur moi",
    sections: [
      { id: "biologie", label: "Biologie", hint: "Bilans sanguins, CPET, marqueurs" },
      { id: "vaccins", label: "Vaccins et médicaments", hint: "Carnet et ordonnances" },
    ],
    families: [],
  },
];

export const SYSTEM_BY_KEY = new Map(SYSTEMS.map((s) => [s.key, s]));

export function systemFor(key: string): System | null {
  return SYSTEM_BY_KEY.get(key as SystemKey) ?? null;
}

/**
 * Les clés de mesure d'un système, dans l'ordre du catalogue.
 *
 * Une mesure n'appartient qu'à un système : la voir apparaître à deux endroits
 * ferait douter de laquelle est la bonne — c'est le défaut qu'on vient de
 * corriger côté données, on ne le réintroduit pas côté écran.
 */
export function metricsOf(key: SystemKey): string[] {
  const fromCatalog = CATEGORY_ORDER.flatMap((category) =>
    METRICS.filter(
      (m) => (METRIC_SYSTEM_OVERRIDE[m.key] ?? CATEGORY_SYSTEM[category]) === key &&
        m.category === category,
    ).map((m) => m.key),
  );

  // Le registre renomme certaines clés du catalogue (`body_mass` → `weight_kg`).
  const logical = fromCatalog.map((catalogKey) => {
    const entry = REGISTRY.find((e) => e.catalog === catalogKey);
    return entry?.key ?? catalogKey;
  });

  return [...new Set([...logical, ...EXTRA_METRICS[key]])];
}

/** Chaque mesure appartient à un système et un seul. */
export function systemOfMetric(metricKey: string): SystemKey | null {
  for (const system of SYSTEMS) {
    if (metricsOf(system.key).includes(metricKey)) return system.key;
  }
  return null;
}

/**
 * Les anciennes routes, et où elles mènent désormais.
 *
 * On redirige plutôt qu'on supprime : un signet ou un lien collé quelque part
 * ne doit pas tomber sur une page manquante.
 */
export const ROUTE_REDIRECTS: Record<string, string> = {
  "/sante": "/cardio",
  "/aerobie": "/cardio#capacite",
  "/force": "/entrainement#force",
  "/recuperation": "/entrainement#recuperation",
  "/biologie": "/dossier#biologie",
  // `/hockey` n'est PAS redirigé : c'est un écran à part entière, avec ses
  // sous-routes `/hockey/[gameId]` et `/hockey/import`. Entraînement y renvoie.
};
