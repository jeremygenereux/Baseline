import { describe, expect, it } from "vitest";

import { stateOf, trackGoal, trackingSentence } from "@/lib/rules/goal-tracking";
import type { DayValue } from "@/lib/series";

const TODAY = "2026-08-03";

/** Série de jours consécutifs finissant aujourd'hui. */
function series(values: (number | null)[]): DayValue[] {
  const end = Date.parse(`${TODAY}T00:00:00Z`);
  const out: DayValue[] = [];
  values.forEach((v, i) => {
    if (v == null) return; // jour non mesuré
    out.push({
      day: new Date(end - (values.length - 1 - i) * 86_400_000).toISOString().slice(0, 10),
      value: v,
    });
  });
  return out;
}

const CORRIDOR = { min: 1.6, max: 2.2 };

function track(values: (number | null)[], windowDays = 28) {
  return trackGoal("protein", "Protéines", "g/kg", CORRIDOR, series(values), TODAY, windowDays);
}

describe("position dans le couloir", () => {
  it("situe une valeur par rapport aux deux bornes", () => {
    expect(stateOf(1.8, CORRIDOR)).toBe("dans");
    expect(stateOf(1.2, CORRIDOR)).toBe("sous");
    expect(stateOf(2.5, CORRIDOR)).toBe("au-dessus");
  });

  it("accepte un couloir ouvert d'un côté", () => {
    expect(stateOf(9999, { min: 1.6, max: null })).toBe("dans");
    expect(stateOf(0.2, { min: 1.6, max: null })).toBe("sous");
    expect(stateOf(0.2, { min: null, max: 2.2 })).toBe("dans");
  });

  it("inclut les bornes plutôt que de les exclure", () => {
    // Atteindre exactement la cible n'est pas la rater.
    expect(stateOf(1.6, CORRIDOR)).toBe("dans");
    expect(stateOf(2.2, CORRIDOR)).toBe("dans");
  });
});

describe("comptage sur la fenêtre", () => {
  it("compte les jours dans le couloir et de chaque côté", () => {
    const t = track([1.8, 1.4, 1.9, 2.6, 1.7]);
    expect(t.met).toBe(3);
    expect(t.below).toBe(1);
    expect(t.above).toBe(1);
    expect(t.measured).toBe(5);
    expect(t.ratePct).toBeCloseTo(60, 6);
  });

  it("ne compte pas un jour non mesuré comme un échec", () => {
    // Oublier son journal n'est pas rater son objectif.
    const t = track([1.8, null, null, 1.9, 1.7]);
    expect(t.measured).toBe(3);
    expect(t.met).toBe(3);
    expect(t.ratePct).toBe(100);
    expect(t.windowDays).toBe(28);
  });

  it("dit toujours son dénominateur", () => {
    // 73 % sur trois jours et 73 % sur quatre-vingt-dix ne se valent pas.
    const t = track([1.8, 1.9, 1.7], 28);
    expect(trackingSentence(t)).toContain("3 jours sur 3 mesurés");
    expect(trackingSentence(t)).toContain("25 jours sans mesure");
  });

  it("écarte ce qui sort de la fenêtre", () => {
    const long = series(Array.from({ length: 60 }, () => 1.8));
    const t = trackGoal("protein", "Protéines", "g/kg", CORRIDOR, long, TODAY, 28);
    expect(t.measured).toBe(28);
  });

  it("ne prétend rien sans aucune mesure", () => {
    const t = track([]);
    expect(t.ratePct).toBeNull();
    expect(t.latest).toBeNull();
    expect(trackingSentence(t)).toContain("Aucune mesure");
  });
});

describe("séries consécutives", () => {
  it("compte la série en cours depuis aujourd'hui", () => {
    const t = track([1.4, 1.8, 1.9, 1.7]);
    expect(t.currentStreak).toBe(3);
  });

  it("remet la série à zéro dès qu'un jour sort du couloir", () => {
    const t = track([1.8, 1.9, 1.7, 2.9]);
    expect(t.currentStreak).toBe(0);
    expect(t.bestStreak).toBe(3);
  });

  it("retient la meilleure série de la fenêtre, pas la dernière", () => {
    const t = track([1.8, 1.8, 1.8, 1.8, 3.0, 1.8, 1.8]);
    expect(t.bestStreak).toBe(4);
    expect(t.currentStreak).toBe(2);
  });

  it("enchaîne par-dessus un jour non mesuré", () => {
    // Un trou ne prouve pas un échec : il ne doit donc pas casser la série.
    const t = track([1.8, null, 1.9, 1.7]);
    expect(t.currentStreak).toBe(3);
  });

  it("situe la dernière valeur connue", () => {
    const t = track([1.8, 1.9, 2.9]);
    expect(t.latest!.value).toBe(2.9);
    expect(t.latestState).toBe("au-dessus");
  });
});
