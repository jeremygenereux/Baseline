import { describe, expect, it } from "vitest";

import {
  MIN_PAIRS,
  adjustAll,
  associate,
  benjaminiHochberg,
  confidenceInterval,
  incompleteBeta,
  pValue,
  pairSeries,
  pearson,
  ranks,
  spearman,
  strengthOf,
  type Association,
} from "@/lib/rules/correlation";

function pairs(xs: number[], ys: number[]) {
  return xs.map((x, i) => ({ x, y: ys[i] }));
}

/** Série pseudo-aléatoire reproductible — pas de `Math.random` dans un test. */
function noise(n: number, seed = 7): number[] {
  const out: number[] = [];
  let s = seed;
  for (let i = 0; i < n; i++) {
    s = (s * 1103515245 + 12345) % 2147483648;
    out.push(s / 2147483648);
  }
  return out;
}

describe("coefficients", () => {
  it("rend 1 et −1 sur des séries parfaitement liées", () => {
    expect(pearson(pairs([1, 2, 3, 4], [2, 4, 6, 8]))!).toBeCloseTo(1, 10);
    expect(pearson(pairs([1, 2, 3, 4], [8, 6, 4, 2]))!).toBeCloseTo(-1, 10);
  });

  it("retrouve un coefficient connu", () => {
    // Σdxdy = 8, Σdx² = Σdy² = 10 → r = 0,8 exactement.
    const r = pearson(pairs([1, 2, 3, 4, 5], [2, 1, 4, 3, 5]))!;
    expect(r).toBeCloseTo(0.8, 10);
  });

  it("refuse de statuer sur une série constante plutôt que de rendre zéro", () => {
    // Zéro voudrait dire « aucun lien mesuré » ; ici il n'y a rien à mesurer.
    expect(pearson(pairs([1, 1, 1, 1], [1, 2, 3, 4]))).toBeNull();
  });

  it("attribue des rangs moyens aux ex æquo", () => {
    expect(ranks([10, 20, 20, 30])).toEqual([1, 2.5, 2.5, 4]);
  });

  it("Spearman voit une relation monotone que Pearson sous-estime", () => {
    // Croissance exponentielle : monotone parfaite, mais courbe.
    const xs = [1, 2, 3, 4, 5, 6, 7, 8];
    const ys = xs.map((x) => Math.exp(x));
    expect(spearman(pairs(xs, ys))!).toBeCloseTo(1, 10);
    expect(pearson(pairs(xs, ys))!).toBeLessThan(0.85);
  });

  it("résiste à une valeur extrême isolée", () => {
    // Une seule nuit blanche ne doit pas retourner le verdict.
    const xs = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    const ys = [1, 2, 3, 4, 5, 6, 7, 8, 9, 1000];
    expect(spearman(pairs(xs, ys))!).toBeCloseTo(1, 10);
  });
});

describe("incertitude", () => {
  it("calcule la fonction bêta incomplète aux bornes", () => {
    expect(incompleteBeta(2, 3, 0)).toBe(0);
    expect(incompleteBeta(2, 3, 1)).toBe(1);
    expect(incompleteBeta(0.5, 0.5, 0.5)).toBeCloseTo(0.5, 6);
  });

  it("retrouve une valeur p de référence", () => {
    // r = 0,5 sur n = 20 : t = 2,4495, df = 18, p bilatéral = 0,0247696.
    expect(pValue(0.5, 20)).toBeCloseTo(0.0247696, 6);
    // r = 0,3 sur n = 30 : t = 1,6641, df = 28, p = 0,1072459.
    expect(pValue(0.3, 30)).toBeCloseTo(0.1072459, 6);
  });

  it("rend une valeur p proche de 1 quand il n'y a aucun lien", () => {
    expect(pValue(0, 50)).toBeCloseTo(1, 6);
  });

  it("donne un intervalle qui contient le coefficient et se resserre avec n", () => {
    const petit = confidenceInterval(0.4, 25)!;
    const grand = confidenceInterval(0.4, 400)!;
    expect(petit[0]).toBeLessThan(0.4);
    expect(petit[1]).toBeGreaterThan(0.4);
    expect(grand[1] - grand[0]).toBeLessThan(petit[1] - petit[0]);
  });

  it("ne prétend pas à un intervalle sur trois points", () => {
    expect(confidenceInterval(0.9, 3)).toBeNull();
  });
});

describe("correction pour tests multiples", () => {
  it("laisse un p isolé inchangé", () => {
    expect(benjaminiHochberg([0.04])[0]).toBeCloseTo(0.04, 10);
  });

  it("relève les valeurs q quand le lot grandit", () => {
    // Le même p = 0,04 ne vaut plus rien parmi vingt tests. La procédure est
    // ascendante : q vaut le minimum de `p·m/rang` sur tous les rangs
    // supérieurs, soit 0,5 ici et non 0,8 — ce qui reste très au-dessus du seuil.
    const seul = benjaminiHochberg([0.04])[0];
    const lot = benjaminiHochberg([0.04, ...Array(19).fill(0.5)])[0];
    expect(seul).toBeCloseTo(0.04, 10);
    expect(lot).toBeCloseTo(0.5, 10);
    expect(lot).toBeGreaterThan(seul);
  });

  it("garde les valeurs q monotones", () => {
    const q = benjaminiHochberg([0.001, 0.008, 0.039, 0.041, 0.042, 0.06, 0.5]);
    for (let i = 1; i < q.length; i++) expect(q[i]).toBeGreaterThanOrEqual(q[i - 1]);
    expect(Math.max(...q)).toBeLessThanOrEqual(1);
  });

  it("ne laisse presque rien passer sur vingt hypothèses de bruit pur", () => {
    // C'est le test qui compte : la pêche aux corrélations doit rentrer bredouille.
    const items = Array.from({ length: 20 }, (_, k) => {
      const xs = noise(60, 7 + k * 13);
      const ys = noise(60, 991 + k * 29);
      return { association: associate(pairs(xs, ys))! };
    });
    const adjusted = adjustAll(items);
    const retenues = adjusted.filter((i) => (i.association.q ?? 1) < 0.1);
    expect(retenues).toHaveLength(0);
  });

  it("laisse passer un lien réel noyé dans du bruit", () => {
    const xs = noise(80, 3);
    const items = [
      // Un vrai lien : y suit x avec un peu de bruit.
      { association: associate(pairs(xs, xs.map((x, i) => x * 2 + noise(80, 55)[i] * 0.35)))! },
      ...Array.from({ length: 15 }, (_, k) => ({
        association: associate(pairs(noise(80, 101 + k * 7), noise(80, 641 + k * 11)))!,
      })),
    ];
    const adjusted = adjustAll(items);
    expect(adjusted[0].association.q!).toBeLessThan(0.01);
    expect(adjusted.slice(1).filter((i) => i.association.q! < 0.1)).toHaveLength(0);
  });
});

describe("association complète", () => {
  it("refuse de conclure sous le minimum de jours appariés", () => {
    // Une corrélation sur douze jours est un dessin, pas une mesure.
    const few = Array.from({ length: MIN_PAIRS - 1 }, (_, i) => ({ x: i, y: i * 2 }));
    expect(associate(few)).toBeNull();
    const enough = Array.from({ length: MIN_PAIRS }, (_, i) => ({ x: i, y: i * 2 }));
    expect(associate(enough)).not.toBeNull();
  });

  it("rapporte la part de variation partagée, pas seulement le coefficient", () => {
    // Un lien de 0,3 n'explique que 9 % de la variation : le dire évite de le
    // prendre pour une explication.
    const a = associate(
      Array.from({ length: 40 }, (_, i) => ({ x: i, y: i })),
    ) as Association;
    expect(a.sharedVariancePct).toBeCloseTo(100, 6);
    expect(strengthOf(0.3)).toBe("modérée");
    expect(strengthOf(0.1)).toBe("négligeable");
  });
});

describe("appariement des séries", () => {
  const sleep = new Map([
    ["2026-07-01", 420],
    ["2026-07-02", 400],
    ["2026-07-03", 460],
  ]);
  const rhr = new Map([
    ["2026-07-01", 50],
    ["2026-07-02", 52],
    ["2026-07-03", 49],
    ["2026-07-04", 48],
  ]);

  it("apparie les mêmes jours sans décalage", () => {
    expect(pairSeries(sleep, rhr)).toEqual([
      { x: 420, y: 50 },
      { x: 400, y: 52 },
      { x: 460, y: 49 },
    ]);
  });

  it("décale d'un jour pour regarder le lendemain", () => {
    // L'entraînement d'hier contre la FC de repos de ce matin.
    expect(pairSeries(sleep, rhr, 1)).toEqual([
      { x: 420, y: 52 },
      { x: 400, y: 49 },
      { x: 460, y: 48 },
    ]);
  });

  it("ignore les jours sans vis-à-vis plutôt que de les combler", () => {
    const trous = new Map([["2026-07-01", 420], ["2026-09-01", 300]]);
    expect(pairSeries(trous, rhr)).toHaveLength(1);
  });
});
