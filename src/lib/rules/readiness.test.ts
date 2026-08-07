import { describe, expect, it } from "vitest";

import {
  READINESS,
  computeReadiness,
  confidenceSentence,
  type ReadinessInputs,
} from "@/lib/rules/readiness";

/** Une journée pleine et sans reproche : les quatre composantes au mieux. */
function inputs(over: Partial<ReadinessInputs> = {}): ReadinessInputs {
  return {
    hrv7: 66,
    hrv28: 60,
    hrvMetric: "SDNN",
    sleep7Min: 480,
    bedtimeRegularityMin: 20,
    rhrRecent: 50,
    rhr28: 52,
    load7: 45,
    load28: 45,
    ...over,
  };
}

describe("socle obligatoire", () => {
  it("refuse tout chiffre sans variabilité cardiaque", () => {
    // « Comment je vais » n'a pas de réponse sans elle.
    const r = computeReadiness(inputs({ hrv7: null, hrv28: null }));
    expect(r.score).toBeNull();
    expect(r.display).toContain("socle manquant");
    expect(r.missing).toContain("Variabilité cardiaque");
  });

  it("refuse tout chiffre sans sommeil", () => {
    const r = computeReadiness(inputs({ sleep7Min: null }));
    expect(r.score).toBeNull();
    expect(r.missing).toEqual(["Sommeil"]);
  });

  it("calcule dès que le socle est là, même sans le reste", () => {
    // C'est la différence avec le HRI : le reste affine, il ne bloque pas.
    const r = computeReadiness(
      inputs({ rhrRecent: null, rhr28: null, load7: null, load28: null }),
    );
    expect(r.score).not.toBeNull();
    expect(r.confidencePct).toBe(
      READINESS.WEIGHTS.variabilite + READINESS.WEIGHTS.sommeil,
    );
    expect(r.missing).toEqual(["Fréquence au repos", "Charge d'entraînement"]);
  });

  it("dit toujours sur quoi il repose", () => {
    // Un 78 sur quatre composantes et un 78 sur deux ne valent pas la même chose.
    expect(confidenceSentence(computeReadiness(inputs()))).toBe("sur les 4 composantes");
    expect(
      confidenceSentence(computeReadiness(inputs({ load7: null, load28: null }))),
    ).toBe("sur 3 composantes sur 4");
  });
});

describe("variabilité cardiaque", () => {
  it("récompense une VFC au-dessus de son repère", () => {
    const haut = computeReadiness(inputs({ hrv7: 70, hrv28: 60 }));
    const bas = computeReadiness(inputs({ hrv7: 48, hrv28: 60 }));
    expect(haut.score!).toBeGreaterThan(bas.score!);
  });

  it("nomme la métrique employée", () => {
    // SDNN et RMSSD ne se comparent pas : l'écran doit dire laquelle a servi.
    const r = computeReadiness(inputs({ hrvMetric: "RMSSD" }));
    expect(r.components.find((c) => c.key === "variabilite")!.basis).toContain("RMSSD");
  });

  it("ne divise jamais par un repère nul", () => {
    expect(computeReadiness(inputs({ hrv28: 0 })).score).toBeNull();
  });
});

describe("sommeil", () => {
  it("pèse la durée et la régularité", () => {
    const regulier = computeReadiness(inputs({ bedtimeRegularityMin: 15 }));
    const erratique = computeReadiness(inputs({ bedtimeRegularityMin: 120 }));
    expect(regulier.score!).toBeGreaterThan(erratique.score!);
  });

  it("ne gonfle pas le score quand la régularité est inconnue", () => {
    // L'inventer à 1 récompenserait les semaines où la montre n'a rien relevé.
    const inconnue = computeReadiness(inputs({ bedtimeRegularityMin: null }));
    const parfaite = computeReadiness(inputs({ bedtimeRegularityMin: 0 }));
    expect(inconnue.score!).toBeLessThanOrEqual(parfaite.score!);
    expect(inconnue.components.find((c) => c.key === "sommeil")!.basis).not.toContain("±");
  });

  it("écrit la durée en heures et minutes", () => {
    const r = computeReadiness(inputs({ sleep7Min: 447 }));
    expect(r.components.find((c) => c.key === "sommeil")!.basis).toContain("7 h 27");
  });
});

describe("fréquence au repos", () => {
  it("pénalise une FC de repos au-dessus du repère", () => {
    const bas = computeReadiness(inputs({ rhrRecent: 50, rhr28: 52 }));
    const haut = computeReadiness(inputs({ rhrRecent: 60, rhr28: 52 }));
    expect(haut.score!).toBeLessThan(bas.score!);
  });

  it("écrit l'écart avec son signe", () => {
    const r = computeReadiness(inputs({ rhrRecent: 58, rhr28: 52 }));
    expect(r.components.find((c) => c.key === "repos")!.basis).toContain("+6");
  });
});

describe("charge d'entraînement", () => {
  it("juge confortable une charge stable", () => {
    const c = computeReadiness(inputs({ load7: 45, load28: 45 })).components.find(
      (x) => x.key === "charge",
    )!;
    expect(c.score).toBe(1);
  });

  it("pénalise une semaine bien au-dessus de l'ordinaire", () => {
    // Une charge haute ne dit pas « mauvais » : elle dit que la disponibilité
    // du jour en pâtit.
    const pic = computeReadiness(inputs({ load7: 120, load28: 45 })).components.find(
      (x) => x.key === "charge",
    )!;
    expect(pic.score!).toBeLessThan(0.5);
  });

  it("pénalise aussi le désentraînement", () => {
    const creux = computeReadiness(inputs({ load7: 5, load28: 45 })).components.find(
      (x) => x.key === "charge",
    )!;
    expect(creux.score!).toBeLessThan(0.5);
  });

  it("ne divise jamais par une charge chronique nulle", () => {
    const c = computeReadiness(inputs({ load28: 0 })).components.find(
      (x) => x.key === "charge",
    )!;
    expect(c.score).toBeNull();
    expect(c.basis).toContain("aucune séance");
  });
});

describe("bandes et bornes", () => {
  it("reste dans [0, 100]", () => {
    const extremes = [
      inputs({ hrv7: 200, hrv28: 60, sleep7Min: 600, bedtimeRegularityMin: 0, rhrRecent: 30, rhr28: 55 }),
      inputs({ hrv7: 10, hrv28: 60, sleep7Min: 60, bedtimeRegularityMin: 300, rhrRecent: 90, rhr28: 50, load7: 300, load28: 20 }),
    ];
    for (const i of extremes) {
      const r = computeReadiness(i);
      expect(r.score!).toBeGreaterThanOrEqual(0);
      expect(r.score!).toBeLessThanOrEqual(100);
    }
  });

  it("nomme la bande", () => {
    expect(computeReadiness(inputs()).band).toBe("solide");
    const mauvais = computeReadiness(
      inputs({ hrv7: 40, hrv28: 60, sleep7Min: 300, bedtimeRegularityMin: 150, rhrRecent: 62, rhr28: 50 }),
    );
    expect(mauvais.band).toBe("à ménager");
  });

  it("garde le score comparable quand une composante s'absente", () => {
    // Les composantes présentes se partagent les 100 points : sans ça, perdre
    // la charge ferait chuter le score de quinze points sans rien signifier.
    const complet = computeReadiness(inputs());
    const sansCharge = computeReadiness(inputs({ load7: null, load28: null }));
    expect(Math.abs(complet.score! - sansCharge.score!)).toBeLessThan(6);
  });
});
