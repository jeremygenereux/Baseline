"use client";

import { useUnits } from "@/components/units-provider";
import type { MetricCard as Card } from "@/lib/data/health";
import { decimalsFor, fromSi, unitLabel } from "@/lib/unit-fields";
import type { DayValue } from "@/lib/series";

/**
 * Une mesure, résumée. Valeur du jour, moyennes glissantes, et la forme de la
 * série sur la fenêtre — c'est la forme qui se lit d'un coup d'œil, pas le
 * chiffre.
 */

const fr = (n: number | null, decimals: number) =>
  n == null ? "—" : n.toFixed(decimals).replace(".", ",");

const ARROW = { hausse: "↑", baisse: "↓", stable: "→" } as const;

/**
 * Une mesure centrée sur zéro se raconte en valeur absolue.
 *
 * La température au poignet est un écart au repère : passer de 0,09 à 0,28 °C
 * n'est pas « +213 % », c'est dix-neuf centièmes de degré.
 */
function movement(card: Card, s: Card["summary"]): string {
  if (card.centered) {
    return s.deltaAbs == null
      ? ""
      : `${fr(Math.abs(s.deltaAbs), card.decimals)} ${card.unit}`.trim();
  }
  return s.deltaPct == null ? "" : `${fr(Math.abs(s.deltaPct), 1)} %`;
}

export function MetricCard({ card }: { card: Card }) {
  const units = useUnits();

  // La base est en SI ; la préférence ne change que la lecture. Une mesure
  // sans grandeur physique — des pas, des bpm — se montre telle quelle.
  const q = card.quantity;
  const show = (v: number | null) => (v == null ? null : q ? fromSi(v, q, units) : v);
  const digits = q ? decimalsFor(q, units) : card.decimals;
  const displayUnit = q ? unitLabel(q, units) : card.unit;
  const view: Card = q
    ? {
        ...card,
        decimals: digits,
        unit: displayUnit,
        summary: {
          ...card.summary,
          latest: card.summary.latest
            ? { ...card.summary.latest, value: show(card.summary.latest.value)! }
            : null,
          mean7: show(card.summary.mean7),
          mean28: show(card.summary.mean28),
          // L'écart absolu se convertit comme une différence : pour une
          // température, le décalage d'origine ne s'applique pas.
          deltaAbs:
            card.summary.deltaAbs == null
              ? null
              : q === "temp"
                ? fromSi(card.summary.deltaAbs, q, units) - fromSi(0, q, units)
                : show(card.summary.deltaAbs)!,
        },
      }
    : card;

  return <MetricBody card={view} />;
}

function MetricBody({ card }: { card: Card }) {
  const s = card.summary;

  return (
    <div className="rounded-lg border border-[var(--border)] p-4">
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-xs text-[var(--text-mute)]" title={card.note ?? undefined}>
          {card.label}
          {card.note ? <span className="ml-1 text-[var(--text-faint)]">*</span> : null}
        </p>
        <span
          className={`font-data text-[10px] ${
            s.direction === "stable" ? "text-[var(--text-faint)]" : "text-[var(--text-mute)]"
          }`}
          title={
            s.deltaAbs == null
              ? undefined
              : `Moyenne 7 j contre 28 j : ${fr(s.deltaAbs, card.decimals)} ${card.unit}`
          }
        >
          {ARROW[s.direction]}
          {s.direction === "stable" ? "" : ` ${movement(card, s)}`}
        </span>
      </div>

      <p className="font-data mt-2 text-xl">
        {fr(s.latest?.value ?? null, card.decimals)}
        {card.unit ? (
          <span className="ml-1 text-xs text-[var(--text-faint)]">{card.unit}</span>
        ) : null}
      </p>

      <Sparkline points={card.points} />

      <div className="font-data mt-2 flex justify-between text-[10px] text-[var(--text-faint)]">
        <span>7 j {fr(s.mean7, card.decimals)}</span>
        <span>28 j {fr(s.mean28, card.decimals)}</span>
        <span>{s.days} j</span>
      </div>
    </div>
  );
}

/**
 * Courbe minimale. L'échelle verticale est bornée par la série elle-même :
 * partir de zéro écraserait une variation de FC de repos entre 46 et 52.
 */
function Sparkline({ points }: { points: DayValue[] }) {
  if (points.length < 2) {
    return (
      <div className="mt-3 flex h-10 items-center">
        <span className="text-[10px] text-[var(--text-faint)]">
          {points.length === 0 ? "aucun point" : "un seul point — pas de courbe"}
        </span>
      </div>
    );
  }

  const values = points.map((p) => p.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const W = 100;
  const H = 28;

  const d = points
    .map((p, i) => {
      const x = (i / (points.length - 1)) * W;
      const y = H - ((p.value - min) / span) * H;
      return `${i === 0 ? "M" : "L"}${x.toFixed(2)},${y.toFixed(2)}`;
    })
    .join(" ");

  const last = points[points.length - 1];
  const lastY = H - ((last.value - min) / span) * H;

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="none"
      className="mt-3 h-10 w-full"
      role="img"
      aria-label={`Série de ${points.length} jours, de ${min} à ${max}`}
    >
      <path d={d} fill="none" stroke="var(--primary)" strokeWidth="1.2" vectorEffect="non-scaling-stroke" />
      <circle cx={W} cy={lastY} r="1.6" fill="var(--primary)" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
