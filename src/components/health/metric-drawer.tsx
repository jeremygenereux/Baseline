"use client";

import { useMemo, useState } from "react";

import { useUnits } from "@/components/units-provider";
import { ORIGIN_LABEL, presentationOf } from "@/lib/metrics/registry";
import { originBreakdown, originSentence } from "@/lib/metrics/resolve";
import { formatMinutes, summarize, windowOf, type DayValue } from "@/lib/series";
import { decimalsFor, fromSi, unitLabel, type Quantity } from "@/lib/unit-fields";
import type { WatchedMetric } from "@/lib/data/dashboard";

/**
 * Le panneau d'une mesure.
 *
 * Une carte ouverte doit apprendre quelque chose qu'une tuile ne dit pas :
 * comment la valeur se déplace sur plusieurs échelles de temps, ce qu'elle vaut
 * un jour précis, d'où elle vient, et **ce qu'elle mesure**. Sans ça, l'ouvrir
 * ne sert à rien.
 */

export const RANGES = [
  { key: "7j", label: "7 j", days: 7 },
  { key: "30j", label: "30 j", days: 30 },
  { key: "90j", label: "90 j", days: 90 },
  { key: "180j", label: "6 mois", days: 180 },
  { key: "365j", label: "1 an", days: 365 },
] as const;

export type RangeKey = (typeof RANGES)[number]["key"];

const QUANTITY_OF: Record<string, Quantity> = {
  weight_kg: "mass",
  lean_mass_kg: "mass",
  fat_mass_kg: "mass",
  muscle_mass_kg: "mass",
  bone_mass_kg: "mass",
  hydration_kg: "mass",
  diet_energy: "energy",
  active_energy: "energy",
  basal_energy: "energy",
  diet_water: "volume",
  wrist_temp: "temp",
  body_temp: "temp",
  walking_speed: "speed",
  running_speed: "speed",
  distance_walk_run: "distance",
  distance_cycling: "distance",
  distance_swimming: "distance",
};

export function MetricDrawer({
  metric,
  today,
  onClose,
}: {
  metric: WatchedMetric;
  today: string;
  onClose: () => void;
}) {
  const units = useUnits();
  const [range, setRange] = useState<RangeKey>("90j");
  const [hover, setHover] = useState<DayValue | null>(null);

  const days = RANGES.find((r) => r.key === range)!.days;
  const points = useMemo(
    () => windowOf(metric.points, today, days),
    [metric.points, today, days],
  );

  const q = QUANTITY_OF[metric.key];
  const decimals = q ? decimalsFor(q, units) : metric.decimals;
  const unit = q ? unitLabel(q, units) : metric.unit;
  const isDuration = metric.unit === "min" && metric.key.startsWith("sleep_");

  const show = (v: number | null) => (v == null ? null : q ? fromSi(v, q, units) : v);
  const format = (v: number | null) =>
    v == null
      ? "—"
      : isDuration
        ? formatMinutes(v)
        : show(v)!.toFixed(decimals).replace(".", ",");

  // Les statistiques suivent la fenêtre : « minimum sur 1 an » et « minimum sur
  // 7 jours » ne disent pas la même chose, et afficher l'un pour l'autre serait
  // une erreur silencieuse.
  const stats = useMemo(() => summarize(points, today), [points, today]);
  const origins = useMemo(() => originBreakdown(points as never), [points]);
  const provenance = originSentence(origins, ORIGIN_LABEL);
  const note = presentationOf(metric.key)?.metric?.note ?? null;

  const shown = hover ?? points[points.length - 1] ?? null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true">
      <button
        type="button"
        aria-label="Fermer"
        onClick={onClose}
        className="absolute inset-0 bg-black/60"
      />
      <aside className="relative flex h-full w-full max-w-lg flex-col overflow-y-auto border-l border-[var(--border)] bg-[var(--surface)] p-6">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="font-display text-lg tracking-tight">{metric.label}</h2>
          <button
            type="button"
            onClick={onClose}
            className="font-data text-xs text-[var(--text-mute)] transition-colors duration-[120ms] hover:text-[var(--text)]"
          >
            Fermer ⎋
          </button>
        </div>

        {/* La valeur affichée suit le survol : c'est le point qu'on regarde. */}
        <p className="font-data mt-4 text-4xl">
          {format(shown?.value ?? null)}
          {unit && !isDuration ? (
            <span className="ml-2 text-sm text-[var(--text-faint)]">{unit}</span>
          ) : null}
        </p>
        <p className="mt-1 h-4 text-xs text-[var(--text-faint)]">
          {shown ? shown.day : ""}
          {hover ? "" : shown && metric.latest?.source ? ` · ${metric.latest.source}` : ""}
        </p>

        <nav className="mt-4 flex flex-wrap gap-1.5" aria-label="Fenêtre">
          {RANGES.map((r) => (
            <button
              key={r.key}
              type="button"
              onClick={() => {
                setRange(r.key);
                setHover(null);
              }}
              className={`font-data rounded-lg border px-3 py-1 text-[11px] transition-colors duration-[120ms] ${
                range === r.key
                  ? "border-[var(--primary-dim)] bg-[var(--primary-dim)]/15 text-[var(--primary)]"
                  : "border-[var(--border)] text-[var(--text-mute)] hover:border-[var(--border-hi)] hover:text-[var(--text)]"
              }`}
            >
              {r.label}
            </button>
          ))}
        </nav>

        <Chart points={points} onHover={setHover} hovered={hover} format={format} />

        <dl className="mt-5 grid grid-cols-2 gap-4">
          <Stat label={`Moyenne ${range}`} value={format(mean(points))} />
          <Stat label="Jours mesurés" value={String(points.length)} />
          <Stat label="Minimum" value={format(stats.min)} />
          <Stat label="Maximum" value={format(stats.max)} />
        </dl>

        {stats.deltaPct != null ? (
          <p className="font-data mt-3 text-xs text-[var(--text-mute)]">
            Moyenne 7 j {format(stats.mean7)} contre 28 j {format(stats.mean28)} —{" "}
            {stats.direction === "stable"
              ? "stable, sous le seuil de bruit"
              : `${stats.direction} de ${Math.abs(stats.deltaPct).toFixed(1).replace(".", ",")} %`}
          </p>
        ) : null}

        <div className="mt-5 border-t border-[var(--border)] pt-4">
          <p className="text-[10px] tracking-wide text-[var(--text-faint)] uppercase">
            Provenance
          </p>
          {/* Une moyenne peut additionner deux appareils qui diffèrent d'un
              écart systématique. Le taire serait honnête au point et
              malhonnête à l'agrégat. */}
          <p className="mt-1 text-xs leading-relaxed text-[var(--text-mute)]">
            {provenance
              ? `Sur ${points.length} jours : ${provenance}.`
              : origins[0]
                ? `${ORIGIN_LABEL[origins[0].origin]}, sur toute la fenêtre.`
                : "Aucune donnée sur cette fenêtre."}
          </p>
        </div>

        {note ? (
          <div className="mt-4 border-t border-[var(--border)] pt-4">
            <p className="text-[10px] tracking-wide text-[var(--text-faint)] uppercase">
              Ce que ça mesure
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[var(--text-mute)]">{note}</p>
          </div>
        ) : null}

        <p className="mt-5 text-xs leading-relaxed text-[var(--text-faint)]">
          Les statistiques ci-dessus portent sur la fenêtre choisie — un minimum sur sept
          jours et un minimum sur un an ne disent pas la même chose.
        </p>
      </aside>
    </div>
  );
}

function mean(points: DayValue[]): number | null {
  if (points.length === 0) return null;
  return points.reduce((a, p) => a + p.value, 0) / points.length;
}

/**
 * La courbe, avec un curseur qui suit la souris.
 *
 * Sans survol, un graphique de trois cent soixante-cinq points ne se lit pas :
 * on voit une forme mais on ne peut nommer aucune journée.
 */
function Chart({
  points,
  onHover,
  hovered,
  format,
}: {
  points: DayValue[];
  onHover: (p: DayValue | null) => void;
  hovered: DayValue | null;
  format: (v: number | null) => string;
}) {
  if (points.length < 2) {
    return (
      <p className="mt-5 text-xs text-[var(--text-faint)]">
        {points.length === 0 ? "Aucun point sur cette fenêtre." : "Un seul point."}
      </p>
    );
  }

  const values = points.map((p) => p.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const W = 100;
  const H = 40;

  const xOf = (i: number) => (i / (points.length - 1)) * W;
  const yOf = (v: number) => H - ((v - min) / span) * H;

  const line = points.map((p, i) => `${i === 0 ? "M" : "L"}${xOf(i).toFixed(2)},${yOf(p.value).toFixed(2)}`).join(" ");
  const index = hovered ? points.indexOf(hovered) : -1;

  return (
    <div className="mt-4">
      <div
        className="relative"
        onMouseLeave={() => onHover(null)}
        onMouseMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const ratio = (e.clientX - rect.left) / rect.width;
          const i = Math.round(ratio * (points.length - 1));
          onHover(points[Math.min(points.length - 1, Math.max(0, i))] ?? null);
        }}
      >
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="h-40 w-full">
          <path d={`${line} L${W},${H} L0,${H} Z`} fill="var(--glow-soft)" />
          <path
            d={line}
            fill="none"
            stroke="var(--primary)"
            strokeWidth="1.4"
            vectorEffect="non-scaling-stroke"
          />
          {index >= 0 ? (
            <>
              <line
                x1={xOf(index)}
                x2={xOf(index)}
                y1="0"
                y2={H}
                stroke="var(--border-hi)"
                strokeWidth="1"
                vectorEffect="non-scaling-stroke"
              />
              <circle
                cx={xOf(index)}
                cy={yOf(points[index].value)}
                r="2.5"
                fill="var(--primary)"
                vectorEffect="non-scaling-stroke"
              />
            </>
          ) : null}
        </svg>
      </div>

      <div className="font-data mt-1 flex justify-between text-[10px] text-[var(--text-faint)]">
        <span>{points[0].day}</span>
        <span>
          {format(min)} – {format(max)}
        </span>
        <span>{points[points.length - 1].day}</span>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[10px] tracking-wide text-[var(--text-faint)] uppercase">{label}</dt>
      <dd className="font-data mt-1 text-sm">{value}</dd>
    </div>
  );
}
