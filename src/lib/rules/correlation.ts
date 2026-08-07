/**
 * BASELINE — mesure d'association entre deux séries quotidiennes (v0.2)
 *
 * Le piège de ce genre de fonctionnalité est connu : croiser quarante mesures
 * entre elles fait mille six cents tests, dont quatre-vingts ressortiront
 * « significatifs » à p < 0,05 par le seul jeu du hasard. Un tableau de bord qui
 * fait ça produit des découvertes tous les jours, et elles sont fausses.
 *
 * Trois garde-fous, dans l'esprit des sept portes du §5 :
 *
 * 1. **Aucune pêche.** On ne teste que des paires déclarées d'avance, avec leur
 *    justification physiologique (`hypotheses.ts`).
 * 2. **Correction pour tests multiples.** Benjamini-Hochberg sur l'ensemble du
 *    lot, parce que même vingt hypothèses en donnent une fausse sur vingt.
 * 3. **Jamais de coefficient sans son incertitude.** `n`, intervalle de
 *    confiance et valeur q accompagnent toujours `r`.
 *
 * Et une limite qu'on ne peut pas corriger, seulement dire : les séries
 * physiologiques quotidiennes sont autocorrélées. Le nombre de jours surestime
 * l'information réellement indépendante, donc les p sont optimistes. C'est écrit
 * à l'écran.
 *
 * Fonctions pures, testées.
 */

// ─────────────────────────────────────────────────────────────
// Fonctions spéciales — pour la loi de Student
// ─────────────────────────────────────────────────────────────

const LANCZOS = [
  76.18009172947146, -86.50532032941677, 24.01409824083091,
  -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5,
];

function gammaln(x: number): number {
  let y = x;
  const tmp = x + 5.5 - (x + 0.5) * Math.log(x + 5.5);
  let ser = 1.000000000190015;
  for (let j = 0; j < 6; j++) ser += LANCZOS[j] / ++y;
  return -tmp + Math.log((2.5066282746310005 * ser) / x);
}

/** Fraction continue de la fonction bêta incomplète (Numerical Recipes). */
function betacf(a: number, b: number, x: number): number {
  const MAXIT = 300;
  const EPS = 3e-16;
  const FPMIN = 1e-300;

  const qab = a + b;
  const qap = a + 1;
  const qam = a - 1;
  let c = 1;
  let d = 1 - (qab * x) / qap;
  if (Math.abs(d) < FPMIN) d = FPMIN;
  d = 1 / d;
  let h = d;

  for (let m = 1; m <= MAXIT; m++) {
    const m2 = 2 * m;
    let aa = (m * (b - m) * x) / ((qam + m2) * (a + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < FPMIN) d = FPMIN;
    c = 1 + aa / c;
    if (Math.abs(c) < FPMIN) c = FPMIN;
    d = 1 / d;
    h *= d * c;

    aa = (-(a + m) * (qab + m) * x) / ((a + m2) * (qap + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < FPMIN) d = FPMIN;
    c = 1 + aa / c;
    if (Math.abs(c) < FPMIN) c = FPMIN;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < EPS) break;
  }
  return h;
}

/** Fonction bêta incomplète régularisée `I_x(a, b)`. */
export function incompleteBeta(a: number, b: number, x: number): number {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const front = Math.exp(
    gammaln(a + b) - gammaln(a) - gammaln(b) + a * Math.log(x) + b * Math.log(1 - x),
  );
  return x < (a + 1) / (a + b + 2)
    ? (front * betacf(a, b, x)) / a
    : 1 - (front * betacf(b, a, 1 - x)) / b;
}

// ─────────────────────────────────────────────────────────────
// Corrélation
// ─────────────────────────────────────────────────────────────

/**
 * En deçà, on ne rapporte rien.
 *
 * Une corrélation sur douze jours est un dessin, pas une mesure : son
 * intervalle de confiance couvre presque tout l'intervalle possible.
 */
export const MIN_PAIRS = 25;

/** Seuil de la valeur q, après correction pour tests multiples. */
export const Q_THRESHOLD = 0.1;

export interface Pair {
  x: number;
  y: number;
}

function meanOf(v: number[]): number {
  return v.reduce((a, b) => a + b, 0) / v.length;
}

export function pearson(pairs: Pair[]): number | null {
  const n = pairs.length;
  if (n < 3) return null;
  const mx = meanOf(pairs.map((p) => p.x));
  const my = meanOf(pairs.map((p) => p.y));

  let sxy = 0;
  let sxx = 0;
  let syy = 0;
  for (const p of pairs) {
    const dx = p.x - mx;
    const dy = p.y - my;
    sxy += dx * dy;
    sxx += dx * dx;
    syy += dy * dy;
  }
  // Une série constante n'a pas de corrélation définie — pas une de zéro.
  if (sxx === 0 || syy === 0) return null;
  return sxy / Math.sqrt(sxx * syy);
}

/** Rangs moyens, pour que les ex æquo ne biaisent pas Spearman. */
export function ranks(values: number[]): number[] {
  const order = values
    .map((value, index) => ({ value, index }))
    .sort((a, b) => a.value - b.value);

  const out = new Array<number>(values.length);
  let i = 0;
  while (i < order.length) {
    let j = i;
    while (j + 1 < order.length && order[j + 1].value === order[i].value) j++;
    const averageRank = (i + j) / 2 + 1;
    for (let k = i; k <= j; k++) out[order[k].index] = averageRank;
    i = j + 1;
  }
  return out;
}

/**
 * Spearman — la corrélation des rangs.
 *
 * Retenue comme mesure principale : une seule nuit blanche ou un seul repas
 * de fête déplacerait un coefficient de Pearson bien plus qu'elle ne déplace
 * un rang.
 */
export function spearman(pairs: Pair[]): number | null {
  if (pairs.length < 3) return null;
  const rx = ranks(pairs.map((p) => p.x));
  const ry = ranks(pairs.map((p) => p.y));
  return pearson(rx.map((x, i) => ({ x, y: ry[i] })));
}

/** Valeur p bilatérale d'un coefficient, sous l'hypothèse nulle r = 0. */
export function pValue(r: number, n: number): number {
  if (n < 3) return 1;
  const df = n - 2;
  if (Math.abs(r) >= 1) return 0;
  const t2 = (r * r * df) / (1 - r * r);
  return incompleteBeta(df / 2, 0.5, df / (df + t2));
}

/** Intervalle de confiance à 95 % par la transformation z de Fisher. */
export function confidenceInterval(r: number, n: number): [number, number] | null {
  if (n < 4 || Math.abs(r) >= 1) return null;
  const z = Math.atanh(r);
  const se = 1 / Math.sqrt(n - 3);
  return [Math.tanh(z - 1.96 * se), Math.tanh(z + 1.96 * se)];
}

/**
 * Benjamini-Hochberg — contrôle du taux de fausses découvertes.
 *
 * Rend une valeur q par test, dans l'ordre d'entrée. Sans cette correction,
 * annoncer « significatif à p < 0,05 » sur vingt hypothèses garantit à peu près
 * une découverte fausse par lot.
 */
export function benjaminiHochberg(pValues: number[]): number[] {
  const m = pValues.length;
  if (m === 0) return [];

  const sorted = pValues
    .map((p, index) => ({ p, index }))
    .sort((a, b) => a.p - b.p);

  const q = new Array<number>(m);
  let previous = 1;
  for (let i = m - 1; i >= 0; i--) {
    const raw = (sorted[i].p * m) / (i + 1);
    // Monotonie : une valeur q ne peut pas dépasser celle d'un p plus grand.
    previous = Math.min(previous, raw, 1);
    q[sorted[i].index] = previous;
  }
  return q;
}

export type Strength = "forte" | "modérée" | "faible" | "négligeable";

/**
 * Qualification de l'ampleur, pas de la certitude.
 *
 * Un coefficient peut être solide et minuscule : sur des séries quotidiennes,
 * ce qui compte est de savoir qu'un lien de 0,2 n'explique que 4 % de la
 * variation, même quand il est bien établi.
 */
export function strengthOf(r: number): Strength {
  const a = Math.abs(r);
  if (a >= 0.5) return "forte";
  if (a >= 0.3) return "modérée";
  if (a >= 0.15) return "faible";
  return "négligeable";
}

export interface Association {
  /** Coefficient de Spearman — la mesure retenue. */
  rho: number;
  /** Pearson, pour comparaison : un net écart signale des valeurs extrêmes. */
  r: number | null;
  n: number;
  p: number;
  /** Renseignée par `adjustAll`, après correction pour tests multiples. */
  q: number | null;
  ci: [number, number] | null;
  strength: Strength;
  direction: "positive" | "négative" | "nulle";
  /** Part de variation partagée, en pourcentage — `rho²`. */
  sharedVariancePct: number;
}

export function associate(pairs: Pair[]): Association | null {
  const n = pairs.length;
  if (n < MIN_PAIRS) return null;

  const rho = spearman(pairs);
  if (rho == null) return null;

  return {
    rho,
    r: pearson(pairs),
    n,
    p: pValue(rho, n),
    q: null,
    ci: confidenceInterval(rho, n),
    strength: strengthOf(rho),
    direction: rho > 0.02 ? "positive" : rho < -0.02 ? "négative" : "nulle",
    sharedVariancePct: rho * rho * 100,
  };
}

/** Applique la correction au lot entier. Les tests se corrigent ensemble. */
export function adjustAll<T extends { association: Association }>(items: T[]): T[] {
  const q = benjaminiHochberg(items.map((i) => i.association.p));
  return items.map((item, i) => ({
    ...item,
    association: { ...item.association, q: q[i] },
  }));
}

/**
 * Apparie deux séries datées, avec un décalage en jours.
 *
 * `lagDays = 1` associe la valeur de `x` du jour N à celle de `y` du jour N+1 —
 * c'est ainsi qu'on regarde si l'entraînement d'hier pèse sur la FC de repos
 * de ce matin.
 */
export function pairSeries(
  x: Map<string, number>,
  y: Map<string, number>,
  lagDays = 0,
): Pair[] {
  const pairs: Pair[] = [];
  for (const [day, xv] of x) {
    const target =
      lagDays === 0
        ? day
        : new Date(Date.parse(`${day}T00:00:00Z`) + lagDays * 86_400_000)
            .toISOString()
            .slice(0, 10);
    const yv = y.get(target);
    if (yv != null && Number.isFinite(xv) && Number.isFinite(yv)) {
      pairs.push({ x: xv, y: yv });
    }
  }
  return pairs;
}
