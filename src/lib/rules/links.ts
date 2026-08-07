/**
 * BASELINE — évaluation des hypothèses (v0.2)
 *
 * Assemble les séries, applique le moteur de corrélation, corrige pour tests
 * multiples, et rend un verdict par hypothèse.
 *
 * Quatre verdicts, et le choix des mots compte :
 *
 * - **retenu** — le lien survit à la correction, dans le sens attendu.
 * - **contraire** — il survit, mais à l'envers. Souvent le plus instructif.
 * - **non concluant** — indiscernable du hasard. Ce n'est *pas* « pas de lien ».
 * - **données insuffisantes** — pas assez de jours appariés pour se prononcer.
 *
 * Fonctions pures, testées.
 */

import {
  MIN_PAIRS,
  Q_THRESHOLD,
  adjustAll,
  associate,
  pairSeries,
  type Association,
} from "@/lib/rules/correlation";
import { HYPOTHESES, seriesKey, type Hypothesis } from "@/lib/rules/hypotheses";

export type Verdict = "retenu" | "contraire" | "non concluant" | "données insuffisantes";

export interface Finding {
  hypothesis: Hypothesis;
  verdict: Verdict;
  association: Association | null;
  /** Jours appariés disponibles, même quand ils ne suffisent pas. */
  pairs: number;
  /** Phrase prête à lire, ou l'explication du refus de conclure. */
  sentence: string;
}

/** Les séries, indexées par `seriesKey` puis par jour. */
export type SeriesData = Map<string, Map<string, number>>;

function fr(n: number, digits = 2): string {
  return n.toFixed(digits).replace(".", ",");
}

/**
 * La phrase qui se lit sans savoir ce qu'est un coefficient de rang.
 *
 * Les libellés sont mis entre guillemets plutôt qu'insérés dans la phrase :
 * « plus durée de sommeil est élevé » ne s'accorde pas, et aucune règle simple
 * ne devine le genre d'une étiquette libre.
 */
function phrase(h: Hypothesis, a: Association): string {
  const verbe = a.direction === "positive" ? "augmente aussi" : "diminue";
  return (
    `Quand « ${h.fromLabel} » augmente, « ${h.toLabel} » ${verbe} — ` +
    `ρ ${fr(a.rho)}, ${fr(a.sharedVariancePct, 0)} % de variation partagée, sur ${a.n} jours.`
  );
}

export function evaluateHypotheses(
  data: SeriesData,
  hypotheses: Hypothesis[] = HYPOTHESES,
): Finding[] {
  // 1. Apparier et calculer, sans encore juger.
  const computed = hypotheses.map((hypothesis) => {
    const from = data.get(seriesKey(hypothesis.from));
    const to = data.get(seriesKey(hypothesis.to));
    const pairs = from && to ? pairSeries(from, to, hypothesis.lagDays) : [];
    return { hypothesis, pairs, association: associate(pairs) };
  });

  // 2. Corriger sur le lot de celles qui ont pu être calculées. Les tests se
  //    corrigent ensemble : une hypothèse écartée faute de données ne compte
  //    pas dans le dénominateur, puisqu'elle n'a pas été testée.
  const testable = computed.filter(
    (c): c is typeof c & { association: Association } => c.association != null,
  );
  const adjusted = new Map(
    adjustAll(testable).map((t) => [t.hypothesis.id, t.association]),
  );

  // 3. Rendre un verdict.
  return computed.map(({ hypothesis, pairs, association }) => {
    if (association == null) {
      return {
        hypothesis,
        verdict: "données insuffisantes" as const,
        association: null,
        pairs: pairs.length,
        sentence:
          `${pairs.length} jour${pairs.length > 1 ? "s" : ""} apparié${pairs.length > 1 ? "s" : ""} ` +
          `sur les ${MIN_PAIRS} nécessaires. Un lien calculé sur moins que ça est un dessin, ` +
          `pas une mesure.`,
      };
    }

    const a = adjusted.get(hypothesis.id) ?? association;

    if ((a.q ?? 1) >= Q_THRESHOLD || a.strength === "négligeable") {
      return {
        hypothesis,
        verdict: "non concluant" as const,
        association: a,
        pairs: pairs.length,
        sentence:
          `Rien qui se distingue du hasard sur ${a.n} jours (ρ ${fr(a.rho)}, q ${fr(a.q ?? 1, 2)}). ` +
          `Absence de preuve n'est pas preuve d'absence : le lien peut exister et être trop ` +
          `ténu pour ressortir ici.`,
      };
    }

    const matches = a.direction === hypothesis.expected;
    return {
      hypothesis,
      verdict: matches ? ("retenu" as const) : ("contraire" as const),
      association: a,
      pairs: pairs.length,
      sentence: phrase(hypothesis, a),
    };
  });
}

const RANK: Record<Verdict, number> = {
  contraire: 0,
  retenu: 1,
  "non concluant": 2,
  "données insuffisantes": 3,
};

/**
 * Les résultats contraires en tête.
 *
 * Un lien qui va à l'envers de ce qu'on attendait est ce qui apprend le plus —
 * soit l'hypothèse est fausse, soit la mesure ne dit pas ce qu'on croit.
 */
export function sortFindings(findings: Finding[]): Finding[] {
  return [...findings].sort((a, b) => {
    const rank = RANK[a.verdict] - RANK[b.verdict];
    if (rank !== 0) return rank;
    const strengthA = Math.abs(a.association?.rho ?? 0);
    const strengthB = Math.abs(b.association?.rho ?? 0);
    return strengthB - strengthA;
  });
}

export interface LinksSummary {
  retenus: number;
  contraires: number;
  nonConcluants: number;
  insuffisants: number;
  /** Nombre d'hypothèses réellement testées — le dénominateur de la correction. */
  tested: number;
}

export function summarize(findings: Finding[]): LinksSummary {
  return {
    retenus: findings.filter((f) => f.verdict === "retenu").length,
    contraires: findings.filter((f) => f.verdict === "contraire").length,
    nonConcluants: findings.filter((f) => f.verdict === "non concluant").length,
    insuffisants: findings.filter((f) => f.verdict === "données insuffisantes").length,
    tested: findings.filter((f) => f.association != null).length,
  };
}
