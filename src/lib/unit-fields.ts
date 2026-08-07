/**
 * BASELINE — champs de saisie sensibles aux unités.
 *
 * Un champ « poids » ne montre pas la même chose selon la préférence, et
 * surtout : ce que l'utilisateur tape doit être **reconverti en SI** avant
 * d'atteindre la base. Sans cette étape, taper « 163 » en livres enregistre
 * 163 kilogrammes — le défaut qui a corrompu le couloir de poids cible.
 *
 * Chaque grandeur déclare ici son unité canonique, son libellé d'affichage et
 * ses deux conversions. Fonctions pures, testées.
 */

import { convert, type UnitPreferences } from "@/lib/units";

export type Quantity =
  | "mass"
  | "distance"
  | "temp"
  | "volume"
  | "energy"
  | "speed"
  | "length";

/** Ce que l'écran doit écrire à côté du champ, selon la préférence. */
export function unitLabel(quantity: Quantity, prefs: UnitPreferences): string {
  switch (quantity) {
    case "mass":
      return prefs.mass === "lb" ? "lb" : "kg";
    case "distance":
      return prefs.distance === "mi" ? "mi" : "km";
    case "temp":
      return prefs.temp === "F" ? "°F" : "°C";
    case "volume":
      return prefs.volume === "floz" ? "oz" : "mL";
    case "energy":
      return prefs.energy === "kJ" ? "kJ" : "kcal";
    case "speed":
      return prefs.speed === "mph" ? "mph" : "km/h";
    case "length":
      // Les circonférences restent en centimètres : les rubans de mesure et
      // les scans ZOZO sont gradués ainsi, et un tour de taille en pouces
      // décimaux ne se lit pas.
      return "cm";
  }
}

/** SI → unité d'affichage. */
export function fromSi(
  value: number,
  quantity: Quantity,
  prefs: UnitPreferences,
): number {
  switch (quantity) {
    case "mass":
      return convert.massFromKg(value, prefs.mass);
    case "distance":
      return convert.distanceFromKm(value, prefs.distance);
    case "temp":
      return convert.tempFromC(value, prefs.temp);
    case "volume":
      return convert.volumeFromMl(value, prefs.volume);
    case "energy":
      return convert.energyFromKcal(value, prefs.energy);
    case "speed":
      return convert.speedFromKmh(value, prefs.speed);
    case "length":
      return value;
  }
}

/** Unité d'affichage → SI. C'est l'étape dont l'absence corrompt la base. */
export function toSi(
  value: number,
  quantity: Quantity,
  prefs: UnitPreferences,
): number {
  switch (quantity) {
    case "mass":
      return convert.massToKg(value, prefs.mass);
    case "distance":
      return convert.distanceToKm(value, prefs.distance);
    case "temp":
      return convert.tempToC(value, prefs.temp);
    case "volume":
      return convert.volumeToMl(value, prefs.volume);
    case "energy":
      return convert.energyToKcal(value, prefs.energy);
    case "speed":
      return convert.speedToKmh(value, prefs.speed);
    case "length":
      return value;
  }
}

/** Décimales raisonnables à l'affichage, par grandeur. */
export function decimalsFor(quantity: Quantity, prefs: UnitPreferences): number {
  switch (quantity) {
    case "mass":
      return 1;
    case "distance":
      return 2;
    case "temp":
      return 1;
    case "volume":
      return prefs.volume === "floz" ? 1 : 0;
    case "energy":
      return 0;
    case "speed":
      return 1;
    case "length":
      return 1;
  }
}

/**
 * Valeur SI → texte à mettre dans un champ de saisie.
 *
 * Virgule décimale : le champ est en français, et `toSiInput` la relit.
 */
export function siToInput(
  si: number | null,
  quantity: Quantity,
  prefs: UnitPreferences,
): string {
  if (si == null) return "";
  const shown = fromSi(si, quantity, prefs);
  return shown.toFixed(decimalsFor(quantity, prefs)).replace(".", ",");
}

/** Texte saisi → valeur SI, ou `null` si le champ est vide ou illisible. */
export function inputToSi(
  text: string | null | undefined,
  quantity: Quantity,
  prefs: UnitPreferences,
): number | null {
  if (text == null) return null;
  const trimmed = text.trim();
  if (trimmed === "") return null;
  const n = Number(trimmed.replace(",", "."));
  if (!Number.isFinite(n)) return null;
  return toSi(n, quantity, prefs);
}

/**
 * Objectifs : quelle grandeur se cache derrière chaque métrique du catalogue.
 * Ce qui n'y figure pas est sans dimension (des pas, des grammes par kilo) et
 * ne se convertit pas.
 */
export const GOAL_QUANTITY: Record<string, Quantity> = {
  weight_kg: "mass",
  kcal: "energy",
  hydration_ml: "volume",
};

/**
 * Reconvertit en SI les champs d'un formulaire avant validation et envoi.
 *
 * À appeler sur les valeurs brutes du formulaire, jamais après : la validation
 * borne des kilogrammes, et « 163 » en livres passerait pour un poids absurde
 * — ou pire, serait accepté tel quel.
 */
export function fieldsToSi<T extends object>(
  raw: T,
  fields: readonly (keyof T & string)[],
  quantity: Quantity,
  prefs: UnitPreferences,
): T {
  const out: Record<string, unknown> = { ...(raw as Record<string, unknown>) };
  for (const key of fields) {
    const text = out[key];
    if (typeof text !== "string" || text.trim() === "") continue;
    const si = inputToSi(text, quantity, prefs);
    // Un champ illisible reste tel quel : c'est à la validation de le refuser,
    // avec son message, plutôt qu'à la conversion de l'effacer en silence.
    if (si != null) out[key] = String(si);
  }
  return out as T;
}
