"use client";

import { useState } from "react";

import { ONSET_WINDOW_S, reconstructForceCurve } from "@/lib/rules/force-curve";
import { THRESHOLDS, fr } from "@/lib/rules/validity";
import type { ForceTest } from "@/lib/data/force";

/**
 * §6.3 — courbes force-temps superposées, « le motif visuel récurrent de
 * l'app ». Les essais invalides apparaissent en pointillé rouge avec le motif.
 * SVG natif (§1.2) : Recharts ne sait pas mélanger deux styles de trait sur une
 * même série.
 *
 * Voir sa rampe de 10 s à côté d'une montée de 3 s enseigne le protocole mieux
 * que n'importe quel texte.
 */

const W = 720;
const H = 300;
const PAD = { top: 16, right: 16, bottom: 34, left: 52 };

export function ForceTimeChart({ tests }: { tests: ForceTest[] }) {
  const [hovered, setHovered] = useState<string | null>(null);

  const curves = tests
    .map((test) => ({ test, curve: reconstructForceCurve(test) }))
    .filter((c): c is { test: ForceTest; curve: NonNullable<typeof c.curve> } =>
      c.curve !== null,
    );

  if (curves.length === 0) {
    return (
      <p className="text-sm text-[var(--text-faint)]">
        Aucune courbe traçable. Il faut le temps au pic, l&apos;impulsion 100 ms et la RFD.
      </p>
    );
  }

  const maxT = Math.max(...curves.map((c) => c.curve.timeToPeakS)) * 1.05;
  const maxF = Math.max(...curves.map((c) => c.curve.peakN)) * 1.1;

  const x = (t: number) => PAD.left + (t / maxT) * (W - PAD.left - PAD.right);
  const y = (f: number) => H - PAD.bottom - (f / maxF) * (H - PAD.top - PAD.bottom);

  const path = (points: { t: number; force: number }[]) =>
    points.map((p, i) => `${i === 0 ? "M" : "L"}${x(p.t).toFixed(1)},${y(p.force).toFixed(1)}`).join(" ");

  const active = curves.find((c) => c.test.id === hovered) ?? null;

  return (
    <div className="space-y-3">
      <div className="overflow-x-auto">
        <svg viewBox={`0 0 ${W} ${H}`} className="h-[300px] w-full min-w-[560px]" role="img"
          aria-label="Courbes force-temps superposées">
          {/* Grille */}
          {[0, 0.25, 0.5, 0.75, 1].map((f) => (
            <g key={f}>
              <line
                x1={PAD.left}
                x2={W - PAD.right}
                y1={y(maxF * f)}
                y2={y(maxF * f)}
                stroke="var(--border)"
                strokeDasharray="2 4"
              />
              <text
                x={PAD.left - 8}
                y={y(maxF * f) + 4}
                textAnchor="end"
                className="font-data"
                fontSize="10"
                fill="var(--text-faint)"
              >
                {Math.round(maxF * f)}
              </text>
            </g>
          ))}

          {/* Fenêtre 2-4 s : la cible de protocole (§5.1) */}
          <rect
            x={x(2)}
            y={PAD.top}
            width={Math.max(0, x(4) - x(2))}
            height={H - PAD.top - PAD.bottom}
            fill="rgba(0,232,123,0.06)"
          />
          <text x={x(2) + 4} y={PAD.top + 12} fontSize="10" fill="var(--primary-dim)">
            cible 2-4 s
          </text>

          {/* Seuil V_RAMP */}
          <line
            x1={x(THRESHOLDS.RAMP_MAX_TIME_TO_PEAK_S)}
            x2={x(THRESHOLDS.RAMP_MAX_TIME_TO_PEAK_S)}
            y1={PAD.top}
            y2={H - PAD.bottom}
            stroke="var(--red)"
            strokeDasharray="3 3"
            opacity="0.5"
          />

          {/* Axe des temps */}
          <line
            x1={PAD.left}
            x2={W - PAD.right}
            y1={H - PAD.bottom}
            y2={H - PAD.bottom}
            stroke="var(--border-hi)"
          />
          {Array.from({ length: Math.ceil(maxT) + 1 }, (_, i) => i).map((t) => (
            <text
              key={t}
              x={x(t)}
              y={H - PAD.bottom + 16}
              textAnchor="middle"
              className="font-data"
              fontSize="10"
              fill="var(--text-faint)"
            >
              {t}
            </text>
          ))}
          <text
            x={W - PAD.right}
            y={H - 4}
            textAnchor="end"
            fontSize="10"
            fill="var(--text-faint)"
          >
            secondes
          </text>

          {curves.map(({ test, curve }) => {
            const isActive = hovered === test.id;
            const color = test.isValid ? "var(--primary)" : "var(--red)";
            const opacity = hovered && !isActive ? 0.25 : 1;

            return (
              <g
                key={test.id}
                opacity={opacity}
                onMouseEnter={() => setHovered(test.id)}
                onMouseLeave={() => setHovered(null)}
                style={{ cursor: "pointer" }}
              >
                {/* Portion mesurée : trait plein */}
                <path
                  d={path(curve.measured)}
                  fill="none"
                  stroke={color}
                  strokeWidth={isActive ? 3 : 2}
                />
                {/* Portion interpolée : pointillé */}
                <path
                  d={path(curve.interpolated)}
                  fill="none"
                  stroke={color}
                  strokeWidth={isActive ? 3 : 2}
                  strokeDasharray="5 4"
                />
                {/* Le pic — point le plus récent d'une courbe (§7.4) */}
                <circle
                  cx={x(curve.timeToPeakS)}
                  cy={y(curve.peakN)}
                  r={isActive ? 5 : 3.5}
                  fill={color}
                />
                {/* Zone d'accroche large pour le survol */}
                <path
                  d={path([...curve.measured, ...curve.interpolated])}
                  fill="none"
                  stroke="transparent"
                  strokeWidth="14"
                />
              </g>
            );
          })}

          {/* Repère de la fenêtre d'onset */}
          <line
            x1={x(ONSET_WINDOW_S)}
            x2={x(ONSET_WINDOW_S)}
            y1={H - PAD.bottom}
            y2={H - PAD.bottom - 8}
            stroke="var(--text-mute)"
          />
        </svg>
      </div>

      <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-hi)] p-4">
        {active ? (
          <div className="space-y-1">
            <p className="text-sm">
              {active.test.day} · {active.test.testType} {active.test.side}
              {active.test.isValid ? null : (
                <span className="ml-2 font-data text-xs text-[var(--red)]">
                  {active.test.validityFlags.join(", ")}
                </span>
              )}
            </p>
            <p className="font-data text-xs text-[var(--text-mute)]">
              pic {Math.round(active.curve.peakN)} N à {fr(active.curve.timeToPeakS, 2)} s ·
              pré-tension {fr(active.curve.preTensionN, 1)} N
            </p>
          </div>
        ) : (
          <p className="text-xs text-[var(--text-faint)]">
            Survole une courbe pour son détail. Vert = essai valide, rouge = invalide.
          </p>
        )}
      </div>

      <p className="text-xs leading-relaxed text-[var(--text-faint)]">
        <span className="text-[var(--text-mute)]">Trait plein</span> : les 100 premières ms,
        déterminées exactement par l&apos;impulsion et la RFD mesurées.{" "}
        <span className="text-[var(--text-mute)]">Pointillé</span> : la montée jusqu&apos;au
        pic, interpolée — l&apos;appareil ne fournit que quatre scalaires par essai, pas
        d&apos;échantillons bruts. Seuls le pic et son instant sont mesurés sur cette portion.
      </p>
    </div>
  );
}
