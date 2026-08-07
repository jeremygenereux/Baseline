import { formatMinutes } from "@/lib/series";
import type { Band, Indicator } from "@/lib/rules/indicators";

/**
 * Un indicateur, dessiné.
 *
 * La jauge fait le travail que le chiffre seul ne fait pas : elle situe. « 51 »
 * ne dit rien ; « 51, dans la bande basse d'une échelle qui va de 38 à 85 » dit
 * tout. Et le repère est écrit sous la jauge — une bande sans repère serait une
 * opinion déguisée en mesure.
 */

const BAND_COLOR: Record<Band, string> = {
  optimal: "var(--primary)",
  bon: "var(--primary-dim)",
  "à surveiller": "var(--amber)",
  "à corriger": "var(--red)",
};

const fr = (n: number, d = 1) => n.toFixed(d).replace(".", ",");

function display(indicator: Indicator): string {
  if (indicator.value == null) return "—";
  // Une durée se lit en heures, pas en 405 minutes.
  if (indicator.scale.unit === "min" && indicator.key === "sleep_duration") {
    return formatMinutes(indicator.value);
  }
  const decimals = Math.abs(indicator.value) >= 100 ? 0 : indicator.scale.unit === "" ? 2 : 1;
  const signed =
    indicator.key === "vascular_age" && indicator.value > 0
      ? `+${fr(indicator.value, 1)}`
      : fr(indicator.value, decimals);
  return signed;
}

export function IndicatorRow({ indicator }: { indicator: Indicator }) {
  const color = indicator.band ? BAND_COLOR[indicator.band] : "var(--text-faint)";
  const unit =
    indicator.scale.unit === "min" && indicator.key === "sleep_duration"
      ? ""
      : indicator.scale.unit;

  return (
    <div className="rounded-lg border border-[var(--border)] p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm">{indicator.label}</p>
          <p className="mt-0.5 text-xs text-[var(--text-faint)]">{indicator.question}</p>
        </div>
        <div className="shrink-0 text-right">
          <p className="font-data text-2xl" style={{ color }}>
            {display(indicator)}
            {unit && indicator.value != null ? (
              <span className="ml-1 text-xs text-[var(--text-faint)]">{unit}</span>
            ) : null}
          </p>
          {indicator.band ? (
            <p className="text-[11px]" style={{ color }}>
              {indicator.band}
            </p>
          ) : null}
        </div>
      </div>

      {indicator.position != null ? (
        <Gauge indicator={indicator} color={color} />
      ) : (
        <p className="mt-3 text-xs leading-relaxed text-[var(--amber)]">
          {indicator.missing}
        </p>
      )}

      {indicator.basis ? (
        <p className="mt-2 text-xs text-[var(--text-mute)]">{indicator.basis}</p>
      ) : null}

      <details className="mt-2">
        <summary className="cursor-pointer text-[11px] text-[var(--text-faint)]">
          D&apos;où vient cette échelle
        </summary>
        <p className="mt-1 text-xs leading-relaxed text-[var(--text-mute)]">
          {indicator.scale.reference}
        </p>
      </details>
    </div>
  );
}

/**
 * La jauge : quatre bandes, et un curseur.
 *
 * Les bandes sont dessinées aux vraies proportions de l'échelle — pas en
 * quarts égaux. Sans ça, la largeur d'une bande mentirait sur son étendue.
 */
function Gauge({ indicator, color }: { indicator: Indicator; color: string }) {
  const { scale } = indicator;
  const span = scale.max - scale.min;
  const stops = [...scale.thresholds].sort((a, b) => a - b);

  const segments = [scale.min, ...stops, scale.max].slice(0, -1).map((from, i) => {
    const to = [...stops, scale.max][i];
    const width = ((to - from) / span) * 100;
    // Les bandes se lisent dans l'ordre de l'échelle ; le sens décide de la
    // couleur : une FC de repos basse est bonne, un VO₂max bas ne l'est pas.
    const rank = scale.direction === "bas" ? i : 3 - i;
    const band: Band = (["optimal", "bon", "à surveiller", "à corriger"] as Band[])[rank];
    return { width, band };
  });

  return (
    <div className="mt-3">
      <div className="flex h-2 overflow-hidden rounded-sm">
        {segments.map((s, i) => (
          <span
            key={i}
            style={{ width: `${s.width}%`, background: BAND_COLOR[s.band], opacity: 0.28 }}
          />
        ))}
      </div>
      <div className="relative h-3">
        <span
          className="absolute top-0 h-3 w-0.5 -translate-x-1/2 rounded-full"
          style={{ left: `${indicator.position! * 100}%`, background: color }}
        />
      </div>
      <div className="font-data flex justify-between text-[10px] text-[var(--text-faint)]">
        <span>{fr(scale.min, scale.unit === "" ? 1 : 0)}</span>
        <span>{fr(scale.max, scale.unit === "" ? 1 : 0)}</span>
      </div>
    </div>
  );
}
