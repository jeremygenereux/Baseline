import { describe, expect, it } from "vitest";

import {
  restingEnergyKcal,
  suggestEnergy,
  suggestProtein,
  suggestWeight,
  type SuggestionInput,
} from "@/lib/rules/suggestions";

/** Le profil réel : 74,3 kg, 172,5 cm, né le 2002-08-29, modéré. */
const JG: SuggestionInput = {
  weightKg: 74.3,
  heightCm: 172.5,
  ageYears: 23,
  sex: "M",
  activity: "moderate",
};

describe("valeurs suggérées pour les objectifs", () => {
  it("calcule Mifflin-St Jeor sur le profil réel", () => {
    // 10×74,3 + 6,25×172,5 − 5×23 + 5 = 1711,1 kcal
    const resting = restingEnergyKcal(JG)!;
    expect(resting.kcal).toBeCloseTo(1711.13, 1);
    expect(resting.basis).toContain("Mifflin-St Jeor");
  });

  it("préfère Katch-McArdle quand la masse maigre est mesurée", () => {
    const resting = restingEnergyKcal({ ...JG, leanMassKg: 60.8 })!;
    // 370 + 21,6 × 60,8 = 1683,28
    expect(resting.kcal).toBeCloseTo(1683.28, 2);
    expect(resting.basis).toContain("Katch-McArdle");
  });

  it("applique le facteur d'activité et rend un couloir, pas un chiffre", () => {
    const s = suggestEnergy(JG);
    // 1711,13 × 1,55 = 2652,3 → ±5 %
    expect(s.min).toBe(2520);
    expect(s.max).toBe(2780);
    expect(s.max! - s.min!).toBeGreaterThan(0);
  });

  it("dit toujours d'où vient le chiffre", () => {
    const s = suggestEnergy(JG);
    expect(s.basis).toContain("Mifflin-St Jeor");
    expect(s.basis).toContain("1,55");
    expect(s.basis).toContain("±5 %");
  });

  it("refuse de suggérer plutôt que d'inventer, et dit ce qui manque", () => {
    const s = suggestEnergy({ ...JG, heightCm: null });
    expect(s.min).toBeNull();
    expect(s.missing).toContain("taille");

    const w = suggestWeight({ ...JG, weightKg: null });
    expect(w.min).toBeNull();
    expect(w.missing).toContain("scan");
  });

  it("suit la littérature citée pour les protéines", () => {
    const s = suggestProtein();
    expect(s.min).toBe(1.6);
    expect(s.max).toBe(2.2);
    expect(s.basis).toContain("Morton");
  });

  it("annonce le couloir de poids comme un maintien, pas un objectif", () => {
    const s = suggestWeight(JG);
    expect(s.min).toBe(73.2);
    expect(s.max).toBe(75.4);
    expect(s.basis).toContain("pas un objectif");
  });

  it("monte la dépense avec le niveau d'activité", () => {
    const sedentary = suggestEnergy({ ...JG, activity: "sedentary" });
    const veryActive = suggestEnergy({ ...JG, activity: "very_active" });
    expect(veryActive.min!).toBeGreaterThan(sedentary.max!);
  });
});
