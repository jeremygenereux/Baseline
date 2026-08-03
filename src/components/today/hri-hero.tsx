"use client";

import { useEffect, useRef, useState } from "react";

import type { HriResult } from "@/lib/rules/hri";

/**
 * §6.1 — le HRI est le héros de la page : grand, avec le glow, et la
 * décomposition des composantes visible sans clic. Un score composite dont on
 * ne voit pas les parties est un score auquel on ne fait pas confiance.
 *
 * §7.5 — une seule séquence orchestrée : le chiffre compte de 0 à sa valeur en
 * 700 ms, puis les composantes apparaissent en cascade à 40 ms d'intervalle.
 */

const COUNT_MS = 700;
const CASCADE_MS = 40;

const BAND_COLOR: Record<string, string> = {
  Prêt: "var(--primary)",
  "En construction": "var(--primary)",
  Attention: "var(--amber)",
  "Non prêt": "var(--red)",
};

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function useCountUp(target: number | null): number {
  const [value, setValue] = useState(target ?? 0);
  const frame = useRef<number | undefined>(undefined);

  useEffect(() => {
    if (target == null) return;
    if (prefersReducedMotion()) {
      setValue(target);
      return;
    }

    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / COUNT_MS);
      const eased = 1 - Math.pow(1 - t, 3); // ease-out
      setValue(Math.round(target * eased));
      if (t < 1) frame.current = requestAnimationFrame(tick);
    };
    setValue(0);
    frame.current = requestAnimationFrame(tick);
    return () => {
      if (frame.current) cancelAnimationFrame(frame.current);
    };
  }, [target]);

  return value;
}

export function HriHero({ hri }: { hri: HriResult }) {
  const displayed = useCountUp(hri.score);
  const [revealed, setRevealed] = useState(prefersReducedMotion());

  useEffect(() => {
    if (prefersReducedMotion()) return setRevealed(true);
    const id = window.setTimeout(() => setRevealed(true), COUNT_MS);
    return () => window.clearTimeout(id);
  }, []);

  const color = hri.band ? BAND_COLOR[hri.band] : "var(--text-mute)";
  const filled = hri.score == null ? 0 : Math.round((hri.score / 100) * 10);

  return (
    <div className="card p-6">
      <p className="font-data text-xs tracking-[0.2em] text-[var(--text-mute)]">HRI</p>

      {hri.score == null ? (
        <>
          <p className="font-display mt-2 text-4xl text-[var(--text-mute)]">—</p>
          <p className="mt-2 text-sm text-[var(--amber)]">données insuffisantes</p>
          <p className="mt-1 text-xs text-[var(--text-faint)]">
            Un score composite dont une composante manque serait un chiffre faux. Les
            composantes neutralisées sont marquées ci-dessous.
          </p>
        </>
      ) : (
        <>
          <p
            className="font-display glow-primary mt-2 text-6xl leading-none tabular-nums"
            style={{ color }}
            aria-label={`Indice de préparation hockey : ${hri.score} sur 100`}
          >
            {displayed}
          </p>
          <p className="font-data mt-3 text-sm tracking-widest" style={{ color }}>
            {"▰".repeat(filled)}
            <span className="text-[var(--text-faint)]">{"▱".repeat(10 - filled)}</span>
          </p>
          <p className="mt-2 text-sm" style={{ color }}>
            {hri.band}
          </p>
        </>
      )}

      <dl className="mt-6 space-y-2 border-t border-[var(--border)] pt-4">
        {hri.components.map((c, i) => (
          <div
            key={c.key}
            className="flex items-baseline justify-between gap-3 transition-opacity duration-300"
            style={{
              opacity: revealed ? 1 : 0,
              transitionDelay: revealed ? `${i * CASCADE_MS}ms` : "0ms",
            }}
          >
            <dt className="text-sm text-[var(--text-mute)]">{c.label}</dt>
            <dd className="flex items-baseline gap-3 text-right">
              <span className="text-xs text-[var(--text-faint)]">{c.detail}</span>
              <span
                className={`font-data w-16 text-sm ${
                  c.score == null ? "text-[var(--amber)]" : "text-[var(--text)]"
                }`}
              >
                {c.score == null ? "——" : `${Math.round(c.score)}/${c.weight}`}
              </span>
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
