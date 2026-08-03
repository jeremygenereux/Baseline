"use client";

import { useMemo, useState } from "react";

import type { Segment, SegmentKey } from "@/lib/data/body";
import { fr } from "@/lib/rules/validity";

/**
 * §6.2 — carte corporelle segmentaire. SVG anatomique de face, cinq polygones.
 *
 * « Le body map n'est pas décoratif : c'est le moyen le plus rapide de voir une
 * asymétrie. Il doit être lisible en une seconde. »
 *
 * D'où un choix d'encodage à expliciter : normaliser l'intensité sur la valeur
 * absolue rendrait le tronc (28,6 kg) éclatant et les bras (3,8 kg) noirs, et
 * un écart de 2 % entre bras serait invisible — exactement ce que la carte doit
 * montrer. L'intensité encode donc **l'écart au sein de la paire**, sur une
 * plage de ±5 %. Le tronc, sans controlatéral, reste neutre. Le kilogramme
 * exact est dans l'infobulle et dans le tableau sous la carte.
 */

export type BodyMapMode = "muscle" | "fat" | "delta";

const MODES: { value: BodyMapMode; label: string }[] = [
  { value: "muscle", label: "Masse musculaire" },
  { value: "fat", label: "Masse grasse" },
  { value: "delta", label: "Δ vs baseline" },
];

/** Seuil de stabilité en mode Δ (§6.2). */
const STABLE_PCT = 1;
/** Amplitude d'asymétrie au-delà de laquelle un segment est à fond. */
const ASYMMETRY_SCALE_PCT = 5;

/**
 * Silhouette de face. Épaules à y=60, taille marquée vers y=140, hanches à
 * y=208, sol à y=400. Vue anatomique : le côté gauche du sujet est à droite de
 * l'écran.
 */
const SHAPES: Record<SegmentKey, string> = {
  trunk: "69,60 131,60 137,96 128,140 133,176 126,208 74,208 67,176 72,140 63,96",
  arm_r: "67,62 51,70 43,112 37,158 33,202 47,204 51,161 59,115 71,80",
  arm_l: "133,62 149,70 157,112 163,158 167,202 153,204 149,161 141,115 129,80",
  leg_r: "75,208 99,208 98,262 92,322 94,400 70,400 67,322 70,260",
  leg_l: "125,208 101,208 102,262 108,322 106,400 130,400 133,322 130,260",
};

function toneFor(
  segment: Segment,
  mode: BodyMapMode,
  pairMean: number | null,
): { fill: string; note: string } {
  if (mode === "delta") {
    const d = segment.delta30Pct;
    if (d == null) return { fill: "var(--surface-hi)", note: "pas d'historique" };
    if (Math.abs(d) <= STABLE_PCT)
      return { fill: "rgba(111,126,134,0.35)", note: "stable" };
    const magnitude = Math.min(1, Math.abs(d) / 5);
    const alpha = 0.2 + magnitude * 0.65;
    return d > 0
      ? { fill: `rgba(0,232,123,${alpha.toFixed(2)})`, note: "gain" }
      : { fill: `rgba(255,176,32,${alpha.toFixed(2)})`, note: "perte" };
  }

  const value = mode === "muscle" ? segment.muscleKg : segment.fatKg;
  if (value == null) return { fill: "var(--surface-hi)", note: "non mesuré" };

  // Sans controlatéral (tronc), on ne peut pas parler d'asymétrie.
  if (pairMean == null || pairMean === 0)
    return { fill: "rgba(0,168,87,0.45)", note: "mesuré" };

  const deviation = ((value - pairMean) / pairMean) * 100;
  const t = Math.max(-1, Math.min(1, deviation / ASYMMETRY_SCALE_PCT));
  const alpha = 0.45 + t * 0.4; // 0,05 (côté faible) → 0,85 (côté fort)
  return {
    fill: `rgba(0,232,123,${alpha.toFixed(2)})`,
    note: `${deviation >= 0 ? "+" : ""}${deviation.toFixed(1).replace(".", ",")} % vs paire`,
  };
}

export function BodyMap({ segments }: { segments: Segment[] }) {
  const [mode, setMode] = useState<BodyMapMode>("muscle");
  const [hovered, setHovered] = useState<SegmentKey | null>(null);

  const byKey = useMemo(
    () => new Map(segments.map((s) => [s.key, s])),
    [segments],
  );

  // Moyenne de chaque paire, pour l'encodage d'asymétrie.
  const pairMeans = useMemo(() => {
    const out = new Map<string, number | null>();
    for (const pair of ["arms", "legs"] as const) {
      const members = segments.filter((s) => s.pair === pair);
      const values = members
        .map((s) => (mode === "fat" ? s.fatKg : s.muscleKg))
        .filter((v): v is number => v != null);
      out.set(pair, values.length === 2 ? (values[0] + values[1]) / 2 : null);
    }
    return out;
  }, [segments, mode]);

  const totalMuscle = segments.reduce((a, s) => a + (s.muscleKg ?? 0), 0);
  const totalFat = segments.reduce((a, s) => a + (s.fatKg ?? 0), 0);

  const active = hovered ? byKey.get(hovered) : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {MODES.map((m) => (
          <button
            key={m.value}
            type="button"
            aria-pressed={mode === m.value}
            onClick={() => setMode(m.value)}
            className={`rounded-lg border px-3 py-2 text-sm transition-colors duration-[120ms] ${
              mode === m.value
                ? "border-[var(--primary-dim)] bg-[var(--primary-dim)]/15 text-[var(--primary)]"
                : "border-[var(--border)] bg-[var(--surface-hi)] text-[var(--text-mute)] hover:border-[var(--border-hi)] hover:text-[var(--text)]"
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        <svg
          viewBox="0 0 200 410"
          className="mx-auto h-[300px] w-auto shrink-0 sm:mx-0"
          role="img"
          aria-label="Carte corporelle segmentaire, vue de face"
        >
          {/* Tête et cou : repères anatomiques, pas des segments mesurés. */}
          <circle cx="100" cy="28" r="19" fill="var(--surface-hi)" stroke="var(--border)" />
          <rect
            x="92"
            y="44"
            width="16"
            height="18"
            fill="var(--surface-hi)"
            stroke="var(--border)"
          />

          {segments.map((segment) => {
            const { fill } = toneFor(segment, mode, pairMeans.get(segment.pair ?? "") ?? null);
            const isActive = hovered === segment.key;
            return (
              <polygon
                key={segment.key}
                points={SHAPES[segment.key]}
                fill={fill}
                stroke={isActive ? "var(--primary)" : "var(--border-hi)"}
                strokeWidth={isActive ? 2 : 1}
                style={{
                  filter: isActive ? "drop-shadow(0 0 8px var(--glow))" : undefined,
                  transition: "fill 120ms, stroke 120ms",
                  cursor: "pointer",
                }}
                onMouseEnter={() => setHovered(segment.key)}
                onMouseLeave={() => setHovered(null)}
                onFocus={() => setHovered(segment.key)}
                onBlur={() => setHovered(null)}
                tabIndex={0}
                aria-label={segment.label}
              />
            );
          })}
        </svg>

        <div className="min-w-0 flex-1 space-y-3">
          <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-hi)] p-4">
            {active ? (
              <>
                <p className="text-sm">{active.label}</p>
                <p className="font-data mt-1 text-lg">
                  {(() => {
                    const value = mode === "fat" ? active.fatKg : active.muscleKg;
                    return value == null ? "—" : fr(value, 2);
                  })()}
                  <span className="ml-1 text-xs text-[var(--text-faint)]">kg</span>
                </p>
                <p className="mt-1 text-xs text-[var(--text-mute)]">
                  {(() => {
                    const value = mode === "fat" ? active.fatKg : active.muscleKg;
                    const total = mode === "fat" ? totalFat : totalMuscle;
                    if (value == null || total === 0) return "—";
                    return `${((value / total) * 100).toFixed(1).replace(".", ",")} % du total segmenté`;
                  })()}
                </p>
                <p className="mt-1 text-xs text-[var(--text-mute)]">
                  {toneFor(active, mode, pairMeans.get(active.pair ?? "") ?? null).note}
                  {active.delta30Pct != null
                    ? ` · Δ 30 j ${active.delta30Pct >= 0 ? "+" : ""}${active.delta30Pct.toFixed(1).replace(".", ",")} %`
                    : " · Δ 30 j —"}
                </p>
              </>
            ) : (
              <p className="text-xs text-[var(--text-faint)]">
                Survole un segment pour sa valeur en kg, sa part du total et son écart sur
                30 jours.
              </p>
            )}
          </div>

          <p className="text-xs leading-relaxed text-[var(--text-faint)]">
            Vue de face : <span className="text-[var(--text-mute)]">ton côté gauche est à droite de l&apos;écran</span>.
            {mode === "delta"
              ? " Vert = gain, ambre = perte, gris = stable sous ±1 %."
              : " L'intensité encode l'écart entre les deux côtés d'une paire, pas la masse absolue — c'est l'asymétrie qu'on cherche à voir. Le tronc, sans controlatéral, reste neutre."}
          </p>
        </div>
      </div>
    </div>
  );
}
