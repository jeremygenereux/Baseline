import { describe, expect, it } from "vitest";

import { IMPERIAL, METRIC } from "@/lib/units";
import {
  GOAL_QUANTITY,
  inputToSi,
  siToInput,
  toSi,
  unitLabel,
} from "@/lib/unit-fields";

describe("saisie sensible aux unités", () => {
  it("reconvertit en SI ce qui a été tapé en livres", () => {
    // Le défaut qui a corrompu le couloir de poids : « 163 » tapé en livres
    // était enregistré comme 163 kilogrammes.
    expect(inputToSi("163", "mass", IMPERIAL)).toBeCloseTo(73.94, 2);
    expect(inputToSi("163", "mass", METRIC)).toBe(163);
  });

  it("fait l'aller-retour sans dérive perceptible", () => {
    for (const prefs of [METRIC, IMPERIAL]) {
      for (const kg of [45, 74.3, 120]) {
        const text = siToInput(kg, "mass", prefs);
        expect(inputToSi(text, "mass", prefs)!).toBeCloseTo(kg, 1);
      }
    }
  });

  it("accepte la virgule décimale française", () => {
    expect(inputToSi("74,3", "mass", METRIC)).toBeCloseTo(74.3, 5);
  });

  it("rend null sur un champ vide ou illisible plutôt que zéro", () => {
    // Zéro serait une valeur, et une valeur fausse.
    expect(inputToSi("", "mass", METRIC)).toBeNull();
    expect(inputToSi("   ", "mass", METRIC)).toBeNull();
    expect(inputToSi("abc", "mass", METRIC)).toBeNull();
    expect(inputToSi(null, "mass", METRIC)).toBeNull();
  });

  it("convertit les autres grandeurs dans le bon sens", () => {
    expect(toSi(100, "distance", IMPERIAL)).toBeCloseTo(160.93, 2);
    expect(toSi(98.6, "temp", IMPERIAL)).toBeCloseTo(37, 2);
    expect(toSi(16, "volume", IMPERIAL)).toBeCloseTo(473.18, 1);
    expect(toSi(1000, "energy", { ...METRIC, energy: "kJ" })).toBeCloseTo(239.01, 1);
  });

  it("laisse les longueurs en centimètres, quelle que soit la préférence", () => {
    // Les rubans et les scans ZOZO sont gradués en centimètres ; un tour de
    // taille en pouces décimaux ne se lit pas.
    expect(unitLabel("length", IMPERIAL)).toBe("cm");
    expect(toSi(82.5, "length", IMPERIAL)).toBe(82.5);
  });

  it("étiquette les champs selon la préférence", () => {
    expect(unitLabel("mass", IMPERIAL)).toBe("lb");
    expect(unitLabel("mass", METRIC)).toBe("kg");
    expect(unitLabel("volume", IMPERIAL)).toBe("oz");
    expect(unitLabel("temp", IMPERIAL)).toBe("°F");
  });

  it("ne convertit que les objectifs qui ont une dimension", () => {
    // Des pas ou des grammes par kilo n'ont pas d'équivalent impérial.
    expect(GOAL_QUANTITY.weight_kg).toBe("mass");
    expect(GOAL_QUANTITY.steps).toBeUndefined();
    expect(GOAL_QUANTITY.protein_g_per_kg).toBeUndefined();
  });
});
