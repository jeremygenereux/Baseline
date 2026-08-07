/**
 * BASELINE — choix de la métrique de variabilité cardiaque (v0.2)
 *
 * Deux métriques cohabitent dans BaseLine :
 *
 * - **RMSSD** — la variation d'un battement au suivant. C'est ce que
 *   rapportent Bevel et la plupart des bagues.
 * - **SDNN** — l'écart-type des intervalles NN sur la fenêtre. C'est la seule
 *   que publie Apple Santé.
 *
 * Elles ne vivent pas sur la même échelle et ne se moyennent jamais ensemble.
 *
 * Mais la composante récupération du HRI (§4.1) repose sur le rapport
 * `VFC 7 j ÷ VFC 28 j` — une grandeur sans dimension. Comparer de la SDNN à de
 * la SDNN est parfaitement licite : l'échelle se simplifie. Ce qui serait faux,
 * c'est de mettre de la RMSSD au numérateur et de la SDNN au dénominateur.
 *
 * D'où la règle : une seule métrique par calcul, celle qui couvre le mieux la
 * fenêtre, et l'app dit toujours laquelle elle a utilisée.
 *
 * Fonctions pures, testées.
 */

export type HrvMetric = "rmssd" | "sdnn";

export const HRV_METRIC_LABEL: Record<HrvMetric, string> = {
  rmssd: "RMSSD",
  sdnn: "SDNN",
};

export interface HrvDay {
  measuredOn: string;
  rmssd: number | null;
  sdnn: number | null;
}

export interface HrvSeries {
  /** `null` quand aucune des deux métriques n'a de donnée. */
  metric: HrvMetric | null;
  /** Valeurs de la seule métrique retenue, dans l'ordre des jours. */
  values: { measuredOn: string; value: number }[];
  /** Jours disponibles pour chaque métrique — sert à expliquer le choix. */
  coverage: { rmssd: number; sdnn: number };
}

/**
 * Retient la métrique la mieux couverte sur la fenêtre.
 *
 * À couverture égale, la RMSSD gagne : c'est celle des appareils portés au
 * quotidien, et celle que le schéma nomme en premier.
 */
export function chooseHrvSeries(days: HrvDay[]): HrvSeries {
  const rmssd = days.filter((d) => d.rmssd != null).length;
  const sdnn = days.filter((d) => d.sdnn != null).length;
  const coverage = { rmssd, sdnn };

  if (rmssd === 0 && sdnn === 0) return { metric: null, values: [], coverage };

  const metric: HrvMetric = rmssd >= sdnn ? "rmssd" : "sdnn";

  return {
    metric,
    values: days
      .map((d) => ({ measuredOn: d.measuredOn, value: metric === "rmssd" ? d.rmssd : d.sdnn }))
      .filter((d): d is { measuredOn: string; value: number } => d.value != null),
    coverage,
  };
}

/**
 * Ce que l'écran doit dire quand les deux métriques sont présentes : passer
 * sous silence qu'on en a écarté une reviendrait à masquer un choix.
 */
export function hrvBasisNote(series: HrvSeries): string | null {
  if (series.metric == null) return null;
  const other = series.metric === "rmssd" ? "sdnn" : "rmssd";
  if (series.coverage[other] === 0) return null;
  return (
    `VFC en ${HRV_METRIC_LABEL[series.metric]} (${series.coverage[series.metric]} j) — ` +
    `${series.coverage[other]} j de ${HRV_METRIC_LABEL[other]} écartés, ` +
    `les deux métriques ne se moyennent pas.`
  );
}
