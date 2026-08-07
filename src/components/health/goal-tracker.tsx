"use client";

import { useUnits } from "@/components/units-provider";
import { GOAL_QUANTITY, fromSi, unitLabel } from "@/lib/unit-fields";
import { trackingSentence, type GoalTracking } from "@/lib/rules/goal-tracking";

/**
 * Tenue d'un objectif sur la fenêtre.
 *
 * La bande dit la même chose que le pourcentage, mais montre aussi de quel
 * côté on sort du couloir — trop bas et trop haut n'appellent pas la même
 * correction.
 */

const fr = (n: number, digits = 1) => n.toFixed(digits).replace(".", ",");

export function GoalTracker({ tracking }: { tracking: GoalTracking }) {
  const units = useUnits();
  const q = GOAL_QUANTITY[tracking.metric];
  const show = (v: number) => (q ? fromSi(v, q, units) : v);
  const unit = q ? unitLabel(q, units) : (tracking.unit ?? "");

  const total = tracking.measured || 1;
  const pct = (n: number) => (n / total) * 100;

  const corridor = [
    tracking.corridor.min == null ? null : fr(show(tracking.corridor.min)),
    tracking.corridor.max == null ? null : fr(show(tracking.corridor.max)),
  ];

  return (
    <div className="rounded-lg border border-[var(--border)] p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-sm">{tracking.label}</span>
        <span className="font-data text-xs text-[var(--text-mute)]">
          {corridor[0] ?? "—"}
          {corridor[0] && corridor[1] ? " – " : ""}
          {corridor[1] ?? ""} {unit}
        </span>
      </div>

      <p className="font-data mt-2 text-xl">
        {tracking.ratePct == null ? "—" : `${fr(tracking.ratePct, 0)} %`}
        <span className="ml-2 text-xs text-[var(--text-faint)]">
          {tracking.met}/{tracking.measured} jours
        </span>
      </p>

      {tracking.measured > 0 ? (
        <div className="mt-3 flex h-2 overflow-hidden rounded-sm">
          <span style={{ width: `${pct(tracking.below)}%` }} className="bg-[var(--amber)]" />
          <span style={{ width: `${pct(tracking.met)}%` }} className="bg-[var(--primary)]" />
          <span style={{ width: `${pct(tracking.above)}%` }} className="bg-[var(--red)]" />
        </div>
      ) : null}

      <div className="font-data mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[10px] text-[var(--text-faint)]">
        {tracking.below > 0 ? <span>{tracking.below} sous</span> : null}
        {tracking.above > 0 ? <span>{tracking.above} au-dessus</span> : null}
        <span>série {tracking.currentStreak} j</span>
        <span>record {tracking.bestStreak} j</span>
        {tracking.latest ? (
          <span>
            dernier {fr(show(tracking.latest.value))} {unit} · {tracking.latestState}
          </span>
        ) : null}
      </div>

      <p className="mt-2 text-xs leading-relaxed text-[var(--text-faint)]">
        {trackingSentence(tracking)}
      </p>
    </div>
  );
}
