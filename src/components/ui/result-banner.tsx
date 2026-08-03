"use client";

import type { SaveResult } from "@/app/saisir/actions";

/**
 * §5 — une mesure qui échoue est enregistrée mais marquée invalide, et le motif
 * est dit. Ce bandeau est l'endroit où on le dit.
 */
export function ResultBanner({ result }: { result: SaveResult | null }) {
  if (!result) return null;

  const invalid = result.ok && (result.flags?.length ?? 0) > 0;
  const tone = !result.ok
    ? "border-[var(--red)]/40 bg-[var(--red)]/10 text-[var(--red)]"
    : invalid
      ? "border-[var(--amber)]/40 bg-[var(--amber)]/10 text-[var(--amber)]"
      : "border-[var(--primary-dim)]/50 bg-[var(--primary-dim)]/10 text-[var(--primary)]";

  return (
    <div className={`rounded-lg border px-4 py-3 ${tone}`} role="status">
      <p className="text-sm font-medium">{result.message}</p>
      {result.flags?.length ? (
        <ul className="mt-2 space-y-1.5">
          {result.flags.map((flag) => (
            <li key={flag.id} className="flex gap-2 text-xs text-[var(--text)]">
              <span className="font-data shrink-0 text-[var(--amber)]">{flag.id}</span>
              <span className="text-[var(--text-mute)]">{flag.message}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
