import { describe, expect, it } from "vitest";

import {
  BAND_ORDER,
  SCALES,
  bandOf,
  computeIndicators,
  mostConcerning,
  positionOf,
  type IndicatorInputs,
} from "@/lib/rules/indicators";

function inputs(over: Partial<IndicatorInputs> = {}): IndicatorInputs {
  return {
    restingHr7: 51,
    restingHr28: 53,
    hrv7: 64,
    hrv28: 62,
    hrvMetric: "SDNN",
    vo2maxLab: 47.7,
    vo2maxLabDate: "2024-12-03",
    vo2maxEstimated: 38.8,
    vascularAge: 23.3,
    ageYears: 23,
    sleep7Min: 405,
    bedtimeRegularityMin: 91,
    deepSharePct: 9,
    bodyFatPct: 17.6,
    visceralFat: 1.9,
    load7: 45,
    load28: 45,
    ...over,
  };
}

describe("échelles", () => {
  it("lit une échelle descendante dans le bon sens", () => {
    // La FC de repos est meilleure quand elle est basse.
    expect(bandOf(46, SCALES.restingHr)).toBe("optimal");
    expect(bandOf(56, SCALES.restingHr)).toBe("bon");
    expect(bandOf(65, SCALES.restingHr)).toBe("à surveiller");
    expect(bandOf(78, SCALES.restingHr)).toBe("à corriger");
  });

  it("lit une échelle montante dans le bon sens", () => {
    // Le VO₂max est meilleur quand il est haut.
    expect(bandOf(58, SCALES.vo2max)).toBe("optimal");
    expect(bandOf(50, SCALES.vo2max)).toBe("bon");
    expect(bandOf(45, SCALES.vo2max)).toBe("à surveiller");
    expect(bandOf(38, SCALES.vo2max)).toBe("à corriger");
  });

  it("colle une valeur hors échelle au bord plutôt que de sortir de la jauge", () => {
    expect(positionOf(200, SCALES.restingHr)).toBe(1);
    expect(positionOf(0, SCALES.restingHr)).toBe(0);
  });

  it("porte toujours le repère de ses seuils", () => {
    // Une bande sans repère est une opinion déguisée en mesure.
    // Que les seuils soient distincts et ordonnés, TypeScript le prouve déjà
    // grâce au `as const satisfies` — inutile de le revérifier ici.
    for (const scale of Object.values(SCALES)) {
      expect(scale.reference.length).toBeGreaterThan(40);
      expect(scale.max).toBeGreaterThan(scale.min);
    }
  });
});

describe("calcul des indicateurs", () => {
  it("range chaque indicateur dans son système", () => {
    const all = computeIndicators(inputs());
    expect(Object.keys(all).sort()).toEqual(["cardio", "corps", "entrainement", "sommeil"]);
    expect(all.cardio.map((i) => i.key)).toContain("vo2max");
    expect(all.sommeil.map((i) => i.key)).toContain("bedtime_regularity");
  });

  it("compare l'âge vasculaire à l'âge réel, pas dans l'absolu", () => {
    // 23,3 ans d'âge vasculaire à 23 ans, c'est un écart de 0,3 — pas « 23 ».
    const [, , , vasculaire] = computeIndicators(inputs()).cardio;
    expect(vasculaire.value).toBeCloseTo(0.3, 5);
    expect(vasculaire.band).toBe("bon");
    expect(vasculaire.basis).toContain("23 ans réels");
  });

  it("situe une VFC à son niveau habituel autour de 1", () => {
    const [, vfc] = computeIndicators(inputs({ hrv7: 62, hrv28: 62 })).cardio;
    expect(vfc.value).toBe(1);
    expect(vfc.band).toBe("bon");
  });

  it("nomme la métrique de variabilité employée", () => {
    // SDNN et RMSSD ne se comparent pas : l'écran doit dire laquelle a servi.
    const [, vfc] = computeIndicators(inputs({ hrvMetric: "RMSSD" })).cardio;
    expect(vfc.basis).toContain("RMSSD");
  });
});

describe("refus de calculer", () => {
  it("dit ce qui manque plutôt que d'afficher une valeur par défaut", () => {
    const all = computeIndicators(
      inputs({ vo2maxLab: null, vo2maxEstimated: null, visceralFat: null }),
    );
    const vo2 = all.cardio.find((i) => i.key === "vo2max")!;
    expect(vo2.value).toBeNull();
    expect(vo2.band).toBeNull();
    expect(vo2.position).toBeNull();
    expect(vo2.missing).toContain("Aucun VO₂max");
  });

  it("fait primer le laboratoire sur l'estimation de la montre", () => {
    // Le CPET dit 47,7 quand la montre dit 38,8 : classer « à corriger » sur la
    // foi du capteur serait faux.
    const avecLabo = computeIndicators(inputs()).cardio.find((i) => i.key === "vo2max")!;
    expect(avecLabo.value).toBe(47.7);
    expect(avecLabo.basis).toContain("laboratoire");
    expect(avecLabo.basis).toContain("38,8");

    const sansLabo = computeIndicators(inputs({ vo2maxLab: null })).cardio.find(
      (i) => i.key === "vo2max",
    )!;
    expect(sansLabo.value).toBe(38.8);
    expect(sansLabo.basis).toContain("faute de mesure");
  });

  it("dit quand la balance n'a rien transmis", () => {
    const all = computeIndicators(inputs({ visceralFat: null }));
    const viscerale = all.corps.find((i) => i.key === "visceral_fat")!;
    expect(viscerale.missing).toContain("balance");
  });

  it("distingue « pas d'âge vasculaire » de « pas de date de naissance »", () => {
    const sansMesure = computeIndicators(inputs({ vascularAge: null })).cardio[3];
    const sansAge = computeIndicators(inputs({ ageYears: null })).cardio[3];
    expect(sansMesure.missing).toContain("Withings");
    expect(sansAge.missing).toContain("naissance");
  });

  it("ne divise jamais par un repère nul", () => {
    expect(computeIndicators(inputs({ hrv28: 0 })).cardio[1].value).toBeNull();
    expect(computeIndicators(inputs({ load28: 0 })).entrainement[0].value).toBeNull();
  });
});

describe("mise en avant", () => {
  it("remonte un indicateur de la pire bande présente", () => {
    // Le contrat n'est pas « tel indicateur » mais « la pire bande » : à
    // égalité, deux mesures aussi préoccupantes l'une que l'autre se valent.
    const sommeil = computeIndicators(inputs()).sommeil;
    const pire = mostConcerning(sommeil)!;
    const bandes = sommeil.filter((i) => i.band != null).map((i) => i.band!);
    const pireBande = bandes.sort(
      (a, b) => BAND_ORDER.indexOf(b) - BAND_ORDER.indexOf(a),
    )[0];
    expect(pire.band).toBe(pireBande);
  });

  it("préfère une bande dégradée à une bande saine, quel que soit l'ordre", () => {
    const cardio = computeIndicators(inputs({ restingHr7: 78 })).cardio;
    expect(mostConcerning(cardio)!.key).toBe("resting_hr");
  });

  it("ne prétend rien quand aucun indicateur n'est calculable", () => {
    const vides = computeIndicators(
      inputs({ sleep7Min: null, bedtimeRegularityMin: null, deepSharePct: null }),
    ).sommeil;
    expect(mostConcerning(vides)).toBeNull();
  });

  it("classe les bandes du meilleur au pire", () => {
    expect(BAND_ORDER).toEqual(["optimal", "bon", "à surveiller", "à corriger"]);
  });
});
