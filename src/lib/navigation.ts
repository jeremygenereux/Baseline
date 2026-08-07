/**
 * BASELINE — plan de navigation.
 *
 * Les groupes suivent désormais les **systèmes du corps** (`lib/systems.ts`),
 * pas les écrans qui existaient. Quatre entrées à plat pour quinze routes, avec
 * `/sante` répété dans trois groupes via des ancres, ne disait rien à personne.
 *
 * La seconde barre apparaît sur toutes les routes d'un groupe — y compris les
 * transverses, qui ont désormais la leur.
 */

import { SYSTEMS } from "@/lib/systems";

/**
 * Deux groupes au premier niveau — le rituel et l'atlas — plus les outils.
 * Les cinq systèmes ne sont plus des entrées de barre : ils sont des
 * sous-pages de Santé, à la Bevel. Leurs URLs n'ont pas bougé.
 */

export interface NavItem {
  href: string;
  label: string;
  /** Une phrase, pour l'infobulle. */
  hint?: string;
}

export interface NavGroup {
  key: string;
  label: string;
  /** Route ouverte quand on clique le groupe lui-même. */
  href: string;
  items: NavItem[];
  /** Routes supplémentaires qui appartiennent au groupe sans y figurer. */
  owns?: string[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    key: "bilan",
    label: "Bilan",
    href: "/bilan",
    items: [
      { href: "/bilan", label: "Aperçu", hint: "Le rendez-vous : hebdo ou mensuel" },
      { href: "/bilan/hebdo", label: "Hebdomadaire", hint: "La semaine, module par module, et le WHO-5" },
      { href: "/bilan/mensuel", label: "Mensuel", hint: "Les quatre tests guidés, puis la revue du mois" },
    ],
  },
  {
    key: "sante",
    label: "Santé",
    href: "/sante",
    items: [
      { href: "/sante", label: "Aperçu", hint: "L'état des systèmes, en anneaux" },
      ...SYSTEMS.map((system) => ({
        href: system.href,
        label: system.label,
        hint: system.question,
      })),
    ],
    // Le hockey garde ses écrans propres : la saison, un match, l'import CSV.
    owns: ["/hockey"],
  },
];

/**
 * Les écrans transverses.
 *
 * Ils n'appartiennent à aucun système, mais ils avaient jusqu'ici pour effet de
 * faire disparaître la seconde barre — l'en-tête changeait de hauteur d'un
 * écran à l'autre, sans raison lisible.
 */
export const TOOLS: NavGroup = {
  key: "outils",
  label: "Outils",
  href: "/saisir",
  items: [
    { href: "/saisir", label: "Saisir", hint: "Tests, circonférences, récupération, bilans" },
    { href: "/importer", label: "Importer", hint: "Apple Santé et Withings" },
    { href: "/profil", label: "Profil", hint: "Repères, unités, objectifs" },
    { href: "/liens", label: "Méthode", hint: "Comment les corrélations sont testées" },
  ],
};

const ALL_GROUPS = [...NAV_GROUPS, TOOLS];

/** Le groupe auquel appartient une route, pour surligner l'en-tête. */
export function groupForPath(pathname: string): NavGroup | null {
  // La correspondance la plus longue gagne : `/hockey/import` reste dans le
  // même groupe que `/hockey`.
  let best: { group: NavGroup; length: number } | undefined;

  const consider = (group: NavGroup, route: string) => {
    if (route === "/") return;
    if (pathname === route || pathname.startsWith(`${route}/`)) {
      if (best === undefined || route.length > best.length) {
        best = { group, length: route.length };
      }
    }
  };

  for (const group of ALL_GROUPS) {
    consider(group, group.href);
    for (const item of group.items) consider(group, item.href.split("#")[0]);
    for (const route of group.owns ?? []) consider(group, route);
  }

  return best?.group ?? null;
}
