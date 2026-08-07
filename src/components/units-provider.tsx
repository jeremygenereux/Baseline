"use client";

import { createContext, useContext, type ReactNode } from "react";

import { METRIC, type UnitPreferences } from "@/lib/units";

/**
 * Les préférences d'unités, disponibles partout.
 *
 * Elles étaient stockées en base et lues par deux écrans seulement : choisir
 * « livres » ne changeait rien ailleurs, ni à l'affichage ni à la saisie. Pire,
 * un objectif tapé en livres était enregistré en kilogrammes sans conversion.
 *
 * La règle reste celle du module `units` : **la base est toujours en SI**. Ce
 * contexte ne sert qu'au bord — ce qu'on montre, et ce qu'on lit d'un champ.
 */
const UnitsContext = createContext<UnitPreferences>(METRIC);

export function UnitsProvider({
  units,
  children,
}: {
  units: UnitPreferences;
  children: ReactNode;
}) {
  return <UnitsContext.Provider value={units}>{children}</UnitsContext.Provider>;
}

export function useUnits(): UnitPreferences {
  return useContext(UnitsContext);
}
