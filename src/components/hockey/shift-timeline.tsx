"use client";

import { useState } from "react";

import { mmss } from "@/lib/format";
import type { Period, Shift } from "@/lib/hockey-types";
import { fr } from "@/lib/rules/validity";

/**
 * §6.4 — timeline de shifts. Chaque shift est une barre horizontale positionnée
 * sur l'horloge du match, hauteur = intensité (Vmax), couleur = zone, les
 * highlights marqués.
 *
 * L'axe est celui de la vidéo (`yt_start_s`) : c'est la seule horloge commune
 * aux shifts et aux périodes.
 */

const W = 900;
const H = 210;
const PAD = { top: 14, right: 12, bottom: 30, left: 12 };
const TRACK = H - PAD.top - PAD.bottom;

/**
 * Une colonne de zone non renseignée n'est pas un zéro mesuré : sans les deux
 * temps, on ne prononce pas de dominante.
 */
function zoneTone(shift: Shift): { fill: string; label: string } {
  const { timeOzS: oz, timeDzS: dz } = shift;
  if (oz == null || dz == null)
    return { fill: "rgba(63,74,81,0.75)", label: "zone non renseignée" };
  if (oz === 0 && dz === 0)
    return { fill: "rgba(63,74,81,0.75)", label: "zone non renseignée" };
  if (oz > dz) return { fill: "rgba(0,232,123,0.75)", label: "à dominante offensive" };
  if (dz > oz) return { fill: "rgba(111,126,134,0.7)", label: "à dominante défensive" };
  return { fill: "rgba(0,168,87,0.6)", label: "équilibré" };
}

export function ShiftTimeline({
  shifts,
  periods,
}: {
  shifts: Shift[];
  periods: Period[];
}) {
  const [hovered, setHovered] = useState<string | null>(null);

  const played = shifts.filter((s) => s.ytStartS != null && s.ytEndS != null);
  if (played.length === 0) {
    return (
      <p className="text-sm text-[var(--text-faint)]">
        Aucun shift horodaté sur la vidéo : la timeline a besoin des timestamps YouTube.
      </p>
    );
  }

  const start = Math.min(
    ...played.map((s) => s.ytStartS!),
    ...periods.filter((p) => p.ytStartS != null).map((p) => p.ytStartS!),
  );
  const end = Math.max(
    ...played.map((s) => s.ytEndS!),
    ...periods.filter((p) => p.ytEndS != null).map((p) => p.ytEndS!),
  );
  const span = Math.max(1, end - start);

  const maxVmax = Math.max(...played.map((s) => s.maxSpeedKmh ?? 0), 1);

  const x = (t: number) => PAD.left + ((t - start) / span) * (W - PAD.left - PAD.right);
  const barHeight = (v: number | null) =>
    Math.max(6, ((v ?? 0) / maxVmax) * TRACK * 0.92);

  const active = played.find((s) => s.id === hovered) ?? null;

  return (
    <div className="space-y-3">
      <div className="overflow-x-auto">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="h-[210px] w-full min-w-[640px]"
          role="img"
          aria-label="Timeline des présences sur glace"
        >
          {/* Bandes de période en fond */}
          {periods
            .filter((p) => p.ytStartS != null && p.ytEndS != null)
            .map((p) => {
              const isPlay = /période/i.test(p.label);
              return (
                <g key={`${p.seq}-${p.label}`}>
                  <rect
                    x={x(p.ytStartS!)}
                    y={PAD.top}
                    width={Math.max(0, x(p.ytEndS!) - x(p.ytStartS!))}
                    height={TRACK}
                    fill={isPlay ? "rgba(20,26,30,0.9)" : "rgba(13,17,20,0.6)"}
                    stroke="var(--border)"
                  />
                  <text
                    x={x(p.ytStartS!) + 4}
                    y={H - PAD.bottom + 14}
                    fontSize="9"
                    fill="var(--text-faint)"
                  >
                    {p.label}
                  </text>
                </g>
              );
            })}

          {/* Ligne de glace */}
          <line
            x1={PAD.left}
            x2={W - PAD.right}
            y1={H - PAD.bottom}
            y2={H - PAD.bottom}
            stroke="var(--border-hi)"
          />

          {played.map((s) => {
            const tone = zoneTone(s);
            const h = barHeight(s.maxSpeedKmh);
            const bx = x(s.ytStartS!);
            const bw = Math.max(2.5, x(s.ytEndS!) - bx);
            const isActive = hovered === s.id;
            return (
              <g
                key={s.id}
                onMouseEnter={() => setHovered(s.id)}
                onMouseLeave={() => setHovered(null)}
                style={{ cursor: "pointer" }}
                opacity={hovered && !isActive ? 0.35 : 1}
              >
                <rect
                  x={bx}
                  y={H - PAD.bottom - h}
                  width={bw}
                  height={h}
                  fill={tone.fill}
                  stroke={isActive ? "var(--primary)" : "transparent"}
                  strokeWidth={isActive ? 1.5 : 0}
                  rx="1.5"
                />
                {s.highlight ? (
                  <circle
                    cx={bx + bw / 2}
                    cy={H - PAD.bottom - h - 7}
                    r="3"
                    fill="var(--primary)"
                  />
                ) : null}
                {s.points > 0 ? (
                  <text
                    x={bx + bw / 2}
                    y={H - PAD.bottom - h - 12}
                    textAnchor="middle"
                    fontSize="9"
                    fill="var(--primary)"
                  >
                    ●
                  </text>
                ) : null}
              </g>
            );
          })}
        </svg>
      </div>

      <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-hi)] p-4">
        {active ? (
          <div className="space-y-1">
            <p className="text-sm">
              Shift {active.shiftNo ?? active.htId} · {active.periodLabel === "E" ? "échauffement" : `période ${active.periodLabel}`}
              {active.highlight ? (
                <span className="ml-2 text-xs text-[var(--primary)]">highlight</span>
              ) : null}
            </p>
            <p className="font-data text-xs text-[var(--text-mute)]">
              {mmss(active.durationS)} de présence · repos {mmss(active.restS)} ·{" "}
              {zoneTone(active).label}
            </p>
            <p className="font-data text-xs text-[var(--text-mute)]">
              Vmax {active.maxSpeedKmh == null ? "—" : `${fr(active.maxSpeedKmh, 1)} km/h`} ·{" "}
              {active.distanceM == null ? "—" : `${Math.round(active.distanceM)} m`} · FC{" "}
              {active.hrMin ?? "—"}–{active.hrMax ?? "—"} bpm
            </p>
          </div>
        ) : (
          <p className="text-xs text-[var(--text-faint)]">
            Survole une barre. Hauteur = vitesse maximale, largeur = durée du shift,
            vert = dominante offensive, gris clair = défensive, gris foncé = zones non
            renseignées à la source.
          </p>
        )}
      </div>
    </div>
  );
}
