/**
 * BASELINE — le bilan périodique : amélioré, stable ou dégradé (v0.3)
 *
 * L'app n'est pas un tracker temps réel — Bevel et la montre le font déjà.
 * C'est un hub qu'on ouvre une fois par semaine, et la question qu'on lui pose
 * n'est pas « combien ? » mais « **est-ce que ça va mieux ?** ». Ce moteur y
 * répond : période courante contre période précédente, mesure par mesure, avec
 * le sens du mieux déclaré à l'avance.
 *
 * Trois garde-fous, hérités du reste du projet :
 *
 * - **Le sens du mieux n'est pas toujours « plus »**. Une FC de repos qui
 *   monte est une dégradation ; un poids ne se juge que contre son couloir
 *   cible, et sans couloir on décrit sans juger.
 * - **Sous le seuil de bruit, on dit « stable »** — annoncer une tendance à
 *   0,4 % reviendrait à inventer un signal (même seuil que `series.ts`).
 * - **Une mesure absente le dit**. Elle ne disparaît pas de la synthèse et ne
 *   tire aucun verdict vers le haut ou le bas.
 *
 * Fonctions pures : ni React, ni Supabase. Le chargeur fournit les séries déjà
 * résolues (registre → cascade), le moteur ne fait qu'interpréter.
 */

import {
  MOVEMENT_THRESHOLD_PCT,
  bedtimeRegularityMin,
  formatMinutes,
  mean,
  windowOf,
  type DayValue,
} from "@/lib/series";
import { fr } from "@/lib/rules/validity";

// ─── Périodes ────────────────────────────────────────────────────

export type Period = "hebdo" | "mensuel";

export const PERIOD_DAYS: Record<Period, number> = { hebdo: 7, mensuel: 30 };

export const PERIOD_LABEL: Record<Period, string> = {
  hebdo: "hebdomadaire",
  mensuel: "mensuel",
};

// ─── Ce qu'on suit, et dans quel sens est le mieux ───────────────

/**
 * `hausse` : plus, c'est mieux. `baisse` : moins, c'est mieux.
 * `couloir` : bien, c'est dedans — le jugement se fait contre des bornes.
 * `null` : on décrit sans juger (pas de sens du mieux défendable).
 */
export type Better = "hausse" | "baisse" | "couloir" | null;

export interface FollowedMetric {
  /** Clés candidates, dans l'ordre de préférence — la première qui a des données gagne. */
  keys: string[];
  label: string;
  unit: string;
  decimals: number;
  better: Better;
  /** Bornes du couloir, quand `better = "couloir"`. Absentes → on décrit. */
  corridor?: { min: number; max: number; source: string } | null;
  /** Rendu en h min plutôt qu'en valeur nue. */
  minutes?: boolean;
  /** Série d'heures de coucher : la valeur suivie est la régularité, pas l'heure. */
  bedtimeRegularity?: boolean;
}

export type ModuleKey = "cardio" | "sommeil" | "corps" | "entrainement" | "mental";

export interface BilanModule {
  key: ModuleKey;
  label: string;
  /** La question à laquelle le module répond. */
  question: string;
  metrics: FollowedMetric[];
}

/**
 * Les modules du bilan, dans l'ordre du parcours.
 *
 * Le mental ferme la marche à dessein : répondre au WHO-5 après avoir vu ses
 * chiffres physiques évite que le score du jour soit dicté par la première
 * carte rouge du parcours.
 */
export const BILAN_MODULES: BilanModule[] = [
  {
    key: "cardio",
    label: "Cardio",
    question: "Mon cœur travaille-t-il moins pour autant ?",
    metrics: [
      { keys: ["resting_hr"], label: "FC de repos", unit: "bpm", decimals: 0, better: "baisse" },
      { keys: ["hrv_rmssd", "hrv_sdnn"], label: "Variabilité", unit: "ms", decimals: 1, better: "hausse" },
      {
        keys: ["bp_systolic"],
        label: "Pression systolique",
        unit: "mmHg",
        decimals: 0,
        better: "couloir",
        corridor: { min: 100, max: 129, source: "repère ACC/AHA — normal sous 120, élevé dès 130" },
      },
      { keys: ["vo2max"], label: "VO₂max estimé", unit: "mL/kg/min", decimals: 1, better: "hausse" },
    ],
  },
  {
    key: "sommeil",
    label: "Sommeil",
    question: "Est-ce que je dors assez, et à heures fixes ?",
    metrics: [
      {
        keys: ["sleep_total_min"],
        label: "Durée de sommeil",
        unit: "min",
        decimals: 0,
        better: "couloir",
        corridor: { min: 420, max: 540, source: "recommandation adulte 7-9 h" },
        minutes: true,
      },
      { keys: ["sleep_deep_min"], label: "Sommeil profond", unit: "min", decimals: 0, better: "hausse", minutes: true },
      {
        keys: ["sleep_bedtime_hour"],
        label: "Régularité du coucher",
        unit: "min",
        decimals: 0,
        better: "baisse",
        bedtimeRegularity: true,
      },
    ],
  },
  {
    key: "corps",
    label: "Corps",
    question: "Ma composition va-t-elle dans le sens que j'ai choisi ?",
    metrics: [
      // Le couloir du poids vient du profil : il est injecté par le chargeur.
      { keys: ["weight_kg"], label: "Poids", unit: "kg", decimals: 1, better: "couloir", corridor: null },
      { keys: ["body_fat_pct"], label: "Masse grasse", unit: "%", decimals: 1, better: "baisse" },
      { keys: ["muscle_mass"], label: "Masse musculaire", unit: "kg", decimals: 1, better: "hausse" },
    ],
  },
  {
    key: "entrainement",
    label: "Entraînement",
    question: "Ai-je bougé plus que la période d'avant ?",
    metrics: [
      { keys: ["exercise_time"], label: "Minutes d'exercice", unit: "min/j", decimals: 0, better: "hausse" },
      { keys: ["steps"], label: "Pas", unit: "pas/j", decimals: 0, better: "hausse" },
    ],
  },
  {
    key: "mental",
    label: "Mental",
    question: "Comment je vais, mesuré plutôt que supposé ?",
    metrics: [
      { keys: ["who5_score"], label: "Bien-être (WHO-5)", unit: "/100", decimals: 0, better: "hausse" },
    ],
  },
];

// ─── Verdicts ────────────────────────────────────────────────────

export type Verdict = "amélioré" | "stable" | "dégradé" | "neutre" | "sans données";

export interface MetricVerdict {
  key: string;
  label: string;
  unit: string;
  decimals: number;
  minutes: boolean;
  /** Moyenne de la période courante, puis de la précédente. */
  now: number | null;
  before: number | null;
  deltaPct: number | null;
  /** Jours couverts sur la période courante — la confiance s'affiche. */
  coverage: number;
  verdict: Verdict;
  /** L'interprétation, en une phrase. */
  sentence: string;
  /**
   * Les valeurs des deux fenêtres, ordonnées par jour — de quoi dessiner la
   * période au lieu de seulement la dire. Vides pour la régularité du coucher,
   * dont les points bruts (des heures) ne sont pas la grandeur jugée.
   */
  spark: { before: number[]; now: number[] };
}

function addDays(day: string, delta: number): string {
  const d = new Date(Date.parse(`${day}T00:00:00Z`) + delta * 86_400_000);
  return d.toISOString().slice(0, 10);
}

function show(value: number, m: { minutes: boolean; decimals: number }): string {
  return m.minutes ? formatMinutes(value) : fr(value, m.decimals);
}

/** L'écart relatif, borné par le seuil de bruit commun à toute l'app. */
function relDelta(now: number, before: number): number | null {
  if (before === 0) return null;
  return ((now - before) / Math.abs(before)) * 100;
}

export function judgeMetric(
  m: FollowedMetric,
  series: Map<string, DayValue[]>,
  today: string,
  periodDays: number,
): MetricVerdict {
  // La première clé qui a des données sur l'une des deux fenêtres gagne —
  // c'est ce qui permet de dire « Variabilité » sans choisir entre RMSSD et
  // SDNN à la place de `chooseHrvSeries`.
  const prevEnd = addDays(today, -periodDays);
  let key = m.keys[0];
  let nowWindow: DayValue[] = [];
  let beforeWindow: DayValue[] = [];
  for (const candidate of m.keys) {
    const s = series.get(candidate) ?? [];
    const w = windowOf(s, today, periodDays);
    const b = windowOf(s, prevEnd, periodDays);
    if (w.length > 0 || b.length > 0) {
      key = candidate;
      nowWindow = w;
      beforeWindow = b;
      break;
    }
  }

  const byDay = (a: DayValue, b: DayValue) => a.day.localeCompare(b.day);
  const base = {
    key,
    label: m.label,
    unit: m.unit,
    decimals: m.decimals,
    minutes: m.minutes ?? false,
    coverage: nowWindow.length,
    spark: m.bedtimeRegularity
      ? { before: [], now: [] }
      : {
          before: [...beforeWindow].sort(byDay).map((p) => p.value),
          now: [...nowWindow].sort(byDay).map((p) => p.value),
        },
  };

  // La régularité du coucher se calcule sur la fenêtre, pas point par point.
  const now = m.bedtimeRegularity
    ? bedtimeRegularityMin(nowWindow.map((p) => p.value))
    : mean(nowWindow.map((p) => p.value));
  const before = m.bedtimeRegularity
    ? bedtimeRegularityMin(beforeWindow.map((p) => p.value))
    : mean(beforeWindow.map((p) => p.value));

  if (now == null) {
    return {
      ...base,
      now: null,
      before,
      deltaPct: null,
      verdict: "sans données",
      sentence: `Aucune mesure de ${m.label.toLowerCase()} sur la période.`,
    };
  }

  if (before == null) {
    return {
      ...base,
      now,
      before: null,
      deltaPct: null,
      verdict: "neutre",
      sentence: `${show(now, base)}${base.minutes ? "" : ` ${m.unit}`} — première période mesurée, le prochain bilan aura un point de comparaison.`,
    };
  }

  const deltaPct = relDelta(now, before);
  // `formatMinutes` écrit déjà « 40 min » : lui accoler l'unité ferait « min min ».
  const unitSuffix = base.minutes ? "" : ` ${m.unit}`;
  const move = `${show(before, base)} → ${show(now, base)}${unitSuffix}`;

  // Couloir : le jugement se fait contre les bornes, pas contre la période
  // précédente — se rapprocher du couloir en montant n'est pas « monter ».
  if (m.better === "couloir") {
    if (!m.corridor) {
      return {
        ...base,
        now,
        before,
        deltaPct,
        verdict: "neutre",
        sentence: `${move}. Sans couloir cible défini, ce chiffre se décrit mais ne se juge pas.`,
      };
    }
    const dist = (v: number) =>
      v < m.corridor!.min ? m.corridor!.min - v : v > m.corridor!.max ? v - m.corridor!.max : 0;
    const dNow = dist(now);
    const dBefore = dist(before);
    if (dNow === 0) {
      return {
        ...base,
        now,
        before,
        deltaPct,
        verdict: dBefore > 0 ? "amélioré" : "stable",
        sentence:
          dBefore > 0
            ? `${move} : de retour dans le couloir (${m.corridor.source}).`
            : `${move} : dans le couloir (${m.corridor.source}).`,
      };
    }
    return {
      ...base,
      now,
      before,
      deltaPct,
      verdict: dNow > dBefore ? "dégradé" : dNow < dBefore ? "amélioré" : "stable",
      sentence:
        dNow > dBefore
          ? `${move} : s'éloigne du couloir de ${show(dNow, base)}${base.minutes ? "" : ` ${m.unit}`} (${m.corridor.source}).`
          : dNow < dBefore
            ? `${move} : se rapproche du couloir, encore à ${show(dNow, base)}${base.minutes ? "" : ` ${m.unit}`} (${m.corridor.source}).`
            : `${move} : hors couloir, sans bouger (${m.corridor.source}).`,
    };
  }

  if (m.better == null) {
    return {
      ...base,
      now,
      before,
      deltaPct,
      verdict: "neutre",
      sentence: `${move}.`,
    };
  }

  // Un « avant » à zéro n'a pas de variation relative — une régularité de
  // coucher parfaite, par exemple. On juge alors en absolu : tout écart est
  // un mouvement, et zéro partout est stable.
  if (deltaPct == null) {
    if (now === before) {
      return { ...base, now, before, deltaPct, verdict: "stable", sentence: `${move} : inchangé.` };
    }
    const improved = m.better === "hausse" ? now > before : now < before;
    return {
      ...base,
      now,
      before,
      deltaPct,
      verdict: improved ? "amélioré" : "dégradé",
      sentence: improved ? `${move} — en progrès.` : `${move} — en recul.`,
    };
  }

  if (Math.abs(deltaPct) < MOVEMENT_THRESHOLD_PCT) {
    return {
      ...base,
      now,
      before,
      deltaPct,
      verdict: "stable",
      sentence: `${move} : stable, sous le seuil de bruit de ${MOVEMENT_THRESHOLD_PCT} %.`,
    };
  }

  const improved = m.better === "hausse" ? deltaPct > 0 : deltaPct < 0;
  const pct = `${deltaPct > 0 ? "+" : ""}${fr(deltaPct, 0)} %`;
  return {
    ...base,
    now,
    before,
    deltaPct,
    verdict: improved ? "amélioré" : "dégradé",
    sentence: improved ? `${move} : ${pct} — en progrès.` : `${move} : ${pct} — en recul.`,
  };
}

// ─── Modules et synthèse ─────────────────────────────────────────

export interface ModuleResult {
  key: ModuleKey;
  label: string;
  question: string;
  verdicts: MetricVerdict[];
  counts: Record<"ameliore" | "stable" | "degrade" | "sansDonnees", number>;
  /** La phrase du module : ce qui a le plus bougé, ou l'absence de mouvement. */
  headline: string;
}

export interface NextStep {
  text: string;
  href?: string;
}

export interface Wrapped {
  period: Period;
  from: string;
  to: string;
  prevFrom: string;
  prevTo: string;
  topGain: MetricVerdict | null;
  topLoss: MetricVerdict | null;
  counts: ModuleResult["counts"];
  /** Mesures avec données ÷ mesures suivies — la confiance de la synthèse. */
  coverage: { measured: number; total: number };
  nextSteps: NextStep[];
}

export interface BilanInputs {
  period: Period;
  today: string;
  series: Map<string, DayValue[]>;
  /** Couloir de poids du profil, en kg — absent tant qu'il n'est pas défini. */
  weightCorridor: { min: number; max: number } | null;
  /** Tests guidés et leur ancienneté, pour les prochaines étapes. */
  dueTests: { label: string; href: string; daysAgo: number | null }[];
}

function significance(v: MetricVerdict): number {
  return v.deltaPct == null ? 0 : Math.abs(v.deltaPct);
}

export function computeBilan(inputs: BilanInputs): {
  modules: ModuleResult[];
  wrapped: Wrapped;
} {
  const periodDays = PERIOD_DAYS[inputs.period];

  const modules: ModuleResult[] = BILAN_MODULES.map((mod) => {
    const verdicts = mod.metrics.map((m) => {
      // Le couloir du poids vient du profil ; celui de la tension est déclaré.
      const withCorridor =
        m.keys[0] === "weight_kg" && inputs.weightCorridor
          ? {
              ...m,
              corridor: {
                ...inputs.weightCorridor,
                source: "ton couloir cible du profil",
              },
            }
          : m;
      return judgeMetric(withCorridor, inputs.series, inputs.today, periodDays);
    });

    const counts = {
      ameliore: verdicts.filter((v) => v.verdict === "amélioré").length,
      stable: verdicts.filter((v) => v.verdict === "stable").length,
      degrade: verdicts.filter((v) => v.verdict === "dégradé").length,
      sansDonnees: verdicts.filter((v) => v.verdict === "sans données").length,
    };

    const mover = [...verdicts]
      .filter((v) => v.verdict === "amélioré" || v.verdict === "dégradé")
      .sort((a, b) => significance(b) - significance(a))[0];

    return {
      key: mod.key,
      label: mod.label,
      question: mod.question,
      verdicts,
      counts,
      headline: mover
        ? mover.sentence
        : counts.sansDonnees === verdicts.length
          ? "Aucune donnée sur la période — rien à interpréter."
          : "Rien n'a bougé au-delà du seuil de bruit. C'est une information, pas un échec.",
    };
  });

  const all = modules.flatMap((m) => m.verdicts);
  const gains = all
    .filter((v) => v.verdict === "amélioré")
    .sort((a, b) => significance(b) - significance(a));
  const losses = all
    .filter((v) => v.verdict === "dégradé")
    .sort((a, b) => significance(b) - significance(a));

  const counts = {
    ameliore: gains.length,
    stable: all.filter((v) => v.verdict === "stable").length,
    degrade: losses.length,
    sansDonnees: all.filter((v) => v.verdict === "sans données").length,
  };

  return {
    modules,
    wrapped: {
      period: inputs.period,
      from: addDays(inputs.today, -(periodDays - 1)),
      to: inputs.today,
      prevFrom: addDays(inputs.today, -(2 * periodDays - 1)),
      prevTo: addDays(inputs.today, -periodDays),
      topGain: gains[0] ?? null,
      topLoss: losses[0] ?? null,
      counts,
      coverage: { measured: all.length - counts.sansDonnees, total: all.length },
      nextSteps: nextSteps(inputs, modules),
    },
  };
}

/**
 * Les prochaines étapes — des actions, pas des vœux.
 *
 * Chaque règle naît d'une donnée de la période et pointe vers l'écran qui
 * permet d'agir. L'ordre est celui de l'importance : ce qui manque avant ce
 * qui s'optimise.
 */
function nextSteps(inputs: BilanInputs, modules: ModuleResult[]): NextStep[] {
  const steps: NextStep[] = [];
  const find = (moduleKey: ModuleKey, label: string) =>
    modules
      .find((m) => m.key === moduleKey)
      ?.verdicts.find((v) => v.label === label) ?? null;

  // 1. Le WHO-5 de la période — c'est lui que le bilan vient chercher.
  const who5 = find("mental", "Bien-être (WHO-5)");
  if (who5?.verdict === "sans données") {
    steps.push({
      text: "Passe le WHO-5 — deux minutes, c'est la seule mesure que rien n'importe à ta place.",
      href: "/saisir?f=wellbeing&bilan=1",
    });
  } else if (who5?.now != null && who5.now < 52) {
    // Volontairement non médical : un seuil publié, une durée, une personne.
    steps.push({
      text: `WHO-5 à ${fr(who5.now, 0)}/100, sous le seuil OMS de 52. Un point bas isolé est une donnée ; s'il persiste au prochain bilan, parles-en à quelqu'un — ce n'est plus une affaire de dashboard.`,
    });
  }

  // 2. Les tests en retard sur leur cadence.
  for (const t of inputs.dueTests) {
    steps.push({
      text:
        t.daysAgo == null
          ? `${t.label} : jamais fait — première référence à poser.`
          : `${t.label} : fait il y a ${t.daysAgo} j, sa cadence est dépassée.`,
      href: t.href,
    });
  }

  // 3. La variabilité en recul — le levier est la charge, pas la volonté.
  const hrv = find("cardio", "Variabilité");
  if (hrv?.verdict === "dégradé") {
    steps.push({
      text: "Variabilité en recul : allège la charge de la semaine qui vient plutôt que de la compenser.",
    });
  }

  // 4. La régularité du coucher — le levier le plus simple du sommeil.
  const reg = find("sommeil", "Régularité du coucher");
  if (reg?.verdict === "dégradé" && reg.now != null && reg.before != null) {
    steps.push({
      text: `Coucher à ± ${fr(reg.now, 0)} min contre ± ${fr(reg.before, 0)} la période d'avant : une heure fixe rendrait chaque nuit plus comparable — et meilleure.`,
    });
  }

  // 5. Le poids sans couloir : le juge est absent, pas la donnée.
  const poids = find("corps", "Poids");
  if (poids && poids.verdict === "neutre" && inputs.weightCorridor == null && poids.now != null) {
    steps.push({
      text: "Ton poids n'a pas de couloir cible : tant qu'il n'est pas défini, le bilan le décrit sans le juger.",
      href: "/profil",
    });
  }

  return steps;
}
