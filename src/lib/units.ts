/**
 * BASELINE — système d'unités.
 *
 * **Règle structurante : la base de données est toujours en SI.** Kilogrammes,
 * centimètres, mètres, degrés Celsius, millilitres, kilocalories, newtons. La
 * conversion n'existe qu'au bord — à l'affichage et à la saisie.
 *
 * Sans cette règle, une préférence changée un mardi rendrait incomparables les
 * mesures d'avant et d'après, et aucune moyenne glissante n'aurait plus de
 * sens. C'est le même principe que le §4.3 pour le VO₂max : on stocke la
 * grandeur physique, on présente la lecture.
 */

export type MassUnit = "kg" | "lb";
export type HeightUnit = "cm" | "ftin";
export type DistanceUnit = "km" | "mi";
export type TempUnit = "C" | "F";
export type VolumeUnit = "ml" | "floz";
export type EnergyUnit = "kcal" | "kJ";
export type SpeedUnit = "kmh" | "mph";

export interface UnitPreferences {
  mass: MassUnit;
  height: HeightUnit;
  distance: DistanceUnit;
  temp: TempUnit;
  volume: VolumeUnit;
  energy: EnergyUnit;
  speed: SpeedUnit;
}

export const METRIC: UnitPreferences = {
  mass: "kg",
  height: "cm",
  distance: "km",
  temp: "C",
  volume: "ml",
  energy: "kcal",
  speed: "kmh",
};

export const IMPERIAL: UnitPreferences = {
  mass: "lb",
  height: "ftin",
  distance: "mi",
  temp: "F",
  volume: "floz",
  energy: "kcal",
  speed: "mph",
};

const LB_PER_KG = 2.204622621848776;
const MI_PER_KM = 0.621371192237334;
const FLOZ_PER_ML = 0.0338140227;
const KJ_PER_KCAL = 4.184;
const CM_PER_IN = 2.54;

/** Nombre à la française : 74,3. */
function fr(n: number, digits: number): string {
  return n.toFixed(digits).replace(".", ",");
}

// ─────────────────────────────────────────────────────────────
// Conversions — SI ⇄ unité d'affichage
// ─────────────────────────────────────────────────────────────

export const convert = {
  massFromKg: (kg: number, unit: MassUnit) => (unit === "lb" ? kg * LB_PER_KG : kg),
  massToKg: (value: number, unit: MassUnit) => (unit === "lb" ? value / LB_PER_KG : value),

  distanceFromKm: (km: number, unit: DistanceUnit) => (unit === "mi" ? km * MI_PER_KM : km),
  distanceToKm: (value: number, unit: DistanceUnit) =>
    unit === "mi" ? value / MI_PER_KM : value,

  tempFromC: (c: number, unit: TempUnit) => (unit === "F" ? c * 1.8 + 32 : c),
  tempToC: (value: number, unit: TempUnit) => (unit === "F" ? (value - 32) / 1.8 : value),

  volumeFromMl: (ml: number, unit: VolumeUnit) => (unit === "floz" ? ml * FLOZ_PER_ML : ml),
  volumeToMl: (value: number, unit: VolumeUnit) =>
    unit === "floz" ? value / FLOZ_PER_ML : value,

  energyFromKcal: (kcal: number, unit: EnergyUnit) =>
    unit === "kJ" ? kcal * KJ_PER_KCAL : kcal,
  energyToKcal: (value: number, unit: EnergyUnit) =>
    unit === "kJ" ? value / KJ_PER_KCAL : value,

  speedFromKmh: (kmh: number, unit: SpeedUnit) => (unit === "mph" ? kmh * MI_PER_KM : kmh),
  speedToKmh: (value: number, unit: SpeedUnit) => (unit === "mph" ? value / MI_PER_KM : value),
};

// ─────────────────────────────────────────────────────────────
// Formatage
// ─────────────────────────────────────────────────────────────

export interface Formatted {
  /** Valeur seule, sans unité — pour les colonnes en mono. */
  value: string;
  unit: string;
  /** Valeur et unité, prêtes à afficher. */
  text: string;
}

function make(value: string, unit: string): Formatted {
  return { value, unit, text: `${value} ${unit}`.trim() };
}

export function formatMass(kg: number | null, prefs: UnitPreferences, digits = 1): Formatted {
  if (kg == null) return make("—", prefs.mass === "lb" ? "lb" : "kg");
  return make(fr(convert.massFromKg(kg, prefs.mass), digits), prefs.mass === "lb" ? "lb" : "kg");
}

/** Taille : centimètres, ou pieds et pouces façon `5′ 8″`. */
export function formatHeight(cm: number | null, prefs: UnitPreferences): Formatted {
  if (cm == null) return make("—", prefs.height === "ftin" ? "" : "cm");
  if (prefs.height === "cm") return make(fr(cm, 1), "cm");

  const totalInches = cm / CM_PER_IN;
  let feet = Math.floor(totalInches / 12);
  let inches = Math.round(totalInches - feet * 12);
  if (inches === 12) {
    feet += 1;
    inches = 0;
  }
  return make(`${feet}′ ${inches}″`, "");
}

export function parseHeightToCm(
  input: { cm?: string; feet?: string; inches?: string },
  prefs: UnitPreferences,
): number | null {
  if (prefs.height === "cm") {
    const n = Number(String(input.cm ?? "").replace(",", "."));
    return Number.isFinite(n) && n > 0 ? n : null;
  }
  const feet = Number(input.feet ?? 0);
  const inches = Number(input.inches ?? 0);
  if (!Number.isFinite(feet) || !Number.isFinite(inches)) return null;
  const cm = (feet * 12 + inches) * CM_PER_IN;
  return cm > 0 ? cm : null;
}

export function formatDistance(
  km: number | null,
  prefs: UnitPreferences,
  digits = 2,
): Formatted {
  if (km == null) return make("—", prefs.distance);
  return make(fr(convert.distanceFromKm(km, prefs.distance), digits), prefs.distance);
}

export function formatTemp(c: number | null, prefs: UnitPreferences, digits = 1): Formatted {
  if (c == null) return make("—", prefs.temp === "F" ? "°F" : "°C");
  return make(fr(convert.tempFromC(c, prefs.temp), digits), prefs.temp === "F" ? "°F" : "°C");
}

export function formatVolume(ml: number | null, prefs: UnitPreferences): Formatted {
  if (ml == null) return make("—", prefs.volume === "floz" ? "oz" : "mL");
  const converted = convert.volumeFromMl(ml, prefs.volume);
  return make(fr(converted, prefs.volume === "floz" ? 1 : 0), prefs.volume === "floz" ? "oz" : "mL");
}

export function formatEnergy(kcal: number | null, prefs: UnitPreferences): Formatted {
  if (kcal == null) return make("—", prefs.energy);
  return make(fr(convert.energyFromKcal(kcal, prefs.energy), 0), prefs.energy);
}

export function formatSpeed(kmh: number | null, prefs: UnitPreferences, digits = 1): Formatted {
  if (kmh == null) return make("—", prefs.speed === "mph" ? "mph" : "km/h");
  return make(
    fr(convert.speedFromKmh(kmh, prefs.speed), digits),
    prefs.speed === "mph" ? "mph" : "km/h",
  );
}

/**
 * La force reste en newtons quelle que soit la préférence.
 *
 * Le Voltra mesure des newtons, les seuils du §5 sont en newtons, et la
 * littérature citée aussi. Convertir en livres-force n'ajouterait qu'une
 * occasion de se tromper de repère.
 */
export function formatForce(newtons: number | null): Formatted {
  if (newtons == null) return make("—", "N");
  return make(String(Math.round(newtons)), "N");
}
