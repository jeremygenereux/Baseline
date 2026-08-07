"use client";

import { useEffect, useState } from "react";

import { confidenceSentence, type Readiness } from "@/lib/rules/readiness";

/**
 * L'état du jour.
 *
 * Contrairement au HRI du §4.1, ce cadran vit tous les jours : il ne se nourrit
 * que de ce qui rentre tout seul. Mais il ne ment jamais sur sa base — le
 * nombre de composantes qui l'ont produit est écrit à côté du chiffre.
 */

const BAND_COLOR: Record<NonNullable<Readiness["band"]>, string> = {
  solide: "var(--primary)",
  correct: "var(--primary)",
  fragile: "var(--amber)",
  "à ménager": "var(--red)",
};

const COUNT_MS = 700;

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function useCountUp(target: number | null): number {
  const [value, setValue] = useState(target ?? 0);

  useEffect(() => {
    if (target == null) return;
    if (prefersReducedMotion()) {
      setValue(target);
      return;
    }
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / COUNT_MS);
      setValue(Math.round(target * (1 - Math.pow(1 - t, 3))));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target]);

  return value;
}

export function ReadinessHero({ readiness }: { readiness: Readiness }) {
  const shown = useCountUp(readiness.score);
  const color = readiness.band ? BAND_COLOR[readiness.band] : "var(--text-faint)";

  return (
    <div className="card h-full p-6">
      <p className="font-data text-xs tracking-[0.2em] text-[var(--text-mute)]">
        ÉTAT DU JOUR
      </p>

      {readiness.score == null ? (
        <>
          <p className="font-display mt-4 text-6xl text-[var(--text-faint)]">—</p>
          <p className="mt-2 text-sm text-[var(--amber)]">socle manquant</p>
          <p className="mt-3 text-xs leading-relaxed text-[var(--text-mute)]">
            Le score demande au minimum la variabilité cardiaque et le sommeil : sans eux,
            « comment je vais » n&apos;a pas de réponse. Il manque{" "}
            {readiness.missing.join(" et ").toLowerCase()}.
          </p>
        </>
      ) : (
        <>
          <div className="mt-4 flex items-baseline gap-3">
            <span className="font-display glow-primary text-6xl" style={{ color }}>
              {shown}
            </span>
            <span className="text-sm" style={{ color }}>
              {readiness.band}
            </span>
          </div>
          <p className="font-data mt-1 text-[11px] text-[var(--text-faint)]">
            {confidenceSentence(readiness)}
          </p>
        </>
      )}

      <dl className="mt-6 space-y-2 border-t border-[var(--border)] pt-4">
        {readiness.components.map((c) => (
          <div key={c.key} className="flex items-baseline justify-between gap-3">
            <dt className="min-w-0 text-xs">
              <span className={c.score == null ? "text-[var(--text-faint)]" : ""}>
                {c.label}
              </span>
              <span className="ml-2 text-[10px] text-[var(--text-faint)]">{c.basis}</span>
            </dt>
            <dd
              className={`font-data shrink-0 text-xs ${
                c.score == null ? "text-[var(--amber)]" : "text-[var(--text-mute)]"
              }`}
            >
              {c.score == null ? "——" : `${Math.round(c.score * 100)} %`}
              <span className="ml-1 text-[10px] text-[var(--text-faint)]">/{c.weight}</span>
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
