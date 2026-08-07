"use client";

import { useMemo, useState, useTransition } from "react";

import { deleteGoal, saveGoal, type ActionResult } from "@/app/profil/actions";
import { NumberField, Toggle } from "@/components/ui/form-controls";
import { GOAL_CATALOG, type Goal } from "@/lib/profile-types";
import type { Suggestion } from "@/lib/rules/suggestions";
import type { UnitPreferences } from "@/lib/units";
import { fr } from "@/lib/rules/validity";
import { useUnits } from "@/components/units-provider";
import { GOAL_QUANTITY, inputToSi, siToInput, unitLabel } from "@/lib/unit-fields";

/**
 * Section Objectifs — un couloir cible par métrique.
 *
 * Un couloir plutôt qu'une valeur unique : « 74 kg » n'est jamais atteint, une
 * plage l'est. C'est aussi ce qu'attend la règle WEIGHT_DRIFT (§4.2), qui
 * compare la tendance 7 jours à un minimum et un maximum.
 */

/** Conversion SI → affichage, utilisable avant que le composant ne soit monté. */
function showInitial(metric: string, si: number, units: UnitPreferences): string {
  const q = GOAL_QUANTITY[metric];
  return q ? siToInput(si, q, units) : si.toString();
}

interface Draft {
  targetMin: string;
  targetMax: string;
  active: boolean;
}

export function GoalsEditor({
  goals,
  suggestions,
}: {
  goals: Goal[];
  suggestions: Suggestion[];
}) {
  const units = useUnits();

  /**
   * Un objectif est stocké en SI. Ce qui s'affiche et ce qui se tape suit la
   * préférence — sans cette conversion, « 163 » saisi en livres devenait
   * 163 kilogrammes en base, et l'alerte WEIGHT_DRIFT criait un couloir absurde.
   */
  const quantityOf = (metric: string) => GOAL_QUANTITY[metric];
  const show = (metric: string, si: number | null | undefined) => {
    const q = quantityOf(metric);
    if (si == null) return "";
    return q ? siToInput(si, q, units) : si.toString();
  };
  const store = (metric: string, text: string) => {
    const q = quantityOf(metric);
    if (!q) return text;
    const si = inputToSi(text, q, units);
    return si == null ? "" : si.toString();
  };
  const labelOf = (metric: string, fallback: string | null) => {
    const q = quantityOf(metric);
    return q ? unitLabel(q, units) : (fallback ?? "");
  };
  const suggestionFor = (metric: string) => suggestions.find((s) => s.metric === metric);
  const byMetric = useMemo(
    () => new Map(goals.map((g) => [g.metric, g])),
    [goals],
  );

  const [drafts, setDrafts] = useState<Record<string, Draft>>(() =>
    Object.fromEntries(
      GOAL_CATALOG.map((c) => {
        const existing = byMetric.get(c.metric);
        return [
          c.metric,
          {
            targetMin: existing?.targetMin == null ? "" : showInitial(c.metric, existing.targetMin, units),
            targetMax: existing?.targetMax == null ? "" : showInitial(c.metric, existing.targetMax, units),
            active: existing?.active ?? false,
          },
        ];
      }),
    ),
  );

  const [result, setResult] = useState<ActionResult | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  function update(metric: string, patch: Partial<Draft>) {
    setDrafts((d) => ({ ...d, [metric]: { ...d[metric], ...patch } }));
  }

  function persist(metric: string) {
    const entry = GOAL_CATALOG.find((c) => c.metric === metric)!;
    const draft = drafts[metric];
    setBusy(metric);
    setResult(null);

    startTransition(async () => {
      const empty = draft.targetMin === "" && draft.targetMax === "";
      const suggestion = suggestionFor(metric);
      const res = empty
        ? await deleteGoal(metric)
        : await saveGoal({
            metric,
            label: entry.label,
            unit: entry.unit,
            suggestedMin: suggestion?.min ?? null,
            suggestedMax: suggestion?.max ?? null,
            suggestionBasis: suggestion?.basis ?? null,
            targetMin: store(metric, draft.targetMin),
            targetMax: store(metric, draft.targetMax),
            active: draft.active,
            notes: null,
          });
      setResult(res);
      setBusy(null);
    });
  }

  return (
    <div className="space-y-5">
      <p className="text-xs leading-relaxed text-[var(--text-mute)]">
        Chaque objectif est un <span className="text-[var(--text)]">couloir</span>, pas
        une valeur. Laisse les deux bornes vides pour supprimer l&apos;objectif ; une
        seule borne suffit si tu n&apos;en vises qu&apos;un côté.
      </p>

      <div className="space-y-4">
        {GOAL_CATALOG.map((entry) => {
          const draft = drafts[entry.metric];
          const saved = byMetric.get(entry.metric);
          const dirty =
            (saved?.targetMin?.toString() ?? "") !== draft.targetMin ||
            (saved?.targetMax?.toString() ?? "") !== draft.targetMax ||
            (saved?.active ?? false) !== draft.active;

          return (
            <div
              key={entry.metric}
              className="space-y-3 rounded-lg border border-[var(--border)] p-4"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="text-sm">
                  {entry.label}
                  {labelOf(entry.metric, entry.unit) ? (
                    <span className="font-data ml-2 text-xs text-[var(--text-faint)]">
                      {labelOf(entry.metric, entry.unit)}
                    </span>
                  ) : null}
                </span>
                {saved && saved.active ? (
                  <span className="font-data text-xs text-[var(--primary)]">
                    {saved.targetMin == null ? "" : show(entry.metric, saved.targetMin)}
                    {saved.targetMin != null && saved.targetMax != null ? " – " : ""}
                    {saved.targetMax == null ? "" : show(entry.metric, saved.targetMax)}
                  </span>
                ) : saved ? (
                  <span className="font-data text-xs text-[var(--text-faint)]">inactif</span>
                ) : (
                  <span className="font-data text-xs text-[var(--text-faint)]">non défini</span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <NumberField
                  label={`Minimum${labelOf(entry.metric, entry.unit) ? ` (${labelOf(entry.metric, entry.unit)})` : ""}`}
                  value={draft.targetMin}
                  onChange={(e) => update(entry.metric, { targetMin: e.target.value })}
                />
                <NumberField
                  label={`Maximum${labelOf(entry.metric, entry.unit) ? ` (${labelOf(entry.metric, entry.unit)})` : ""}`}
                  value={draft.targetMax}
                  onChange={(e) => update(entry.metric, { targetMax: e.target.value })}
                />
              </div>

              <Toggle
                label="Objectif actif"
                checked={draft.active}
                onChange={(v) => update(entry.metric, { active: v })}
              />

              {entry.hint ? (
                <p className="text-xs text-[var(--text-faint)]">{entry.hint}</p>
              ) : null}

              {/* Une suggestion propose, elle ne décide pas — et elle dit
                  toujours d'où vient son chiffre. */}
              {(() => {
                const s = suggestionFor(entry.metric);
                if (!s) return null;
                if (s.min == null && s.max == null) {
                  return (
                    <p className="text-xs text-[var(--text-faint)]">
                      Suggestion indisponible — il manque {s.missing}.
                    </p>
                  );
                }
                return (
                  <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-hi)] p-3">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <span className="font-data text-xs text-[var(--text)]">
                        Suggestion{" "}
                        {s.min == null
                          ? ""
                          : show(entry.metric, s.min) || fr(s.min, s.min < 10 ? 2 : 0)}
                        {s.min != null && s.max != null ? " – " : ""}
                        {s.max == null
                          ? ""
                          : show(entry.metric, s.max) || fr(s.max, s.max < 10 ? 2 : 0)}
                        {labelOf(entry.metric, entry.unit)
                          ? ` ${labelOf(entry.metric, entry.unit)}`
                          : ""}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          update(entry.metric, {
                            targetMin: s.min == null ? "" : show(entry.metric, s.min) || s.min.toString(),
                            targetMax: s.max == null ? "" : show(entry.metric, s.max) || s.max.toString(),
                            active: true,
                          })
                        }
                        className="text-xs text-[var(--primary)] underline"
                      >
                        Utiliser
                      </button>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[var(--text-faint)]">
                      {s.basis}
                    </p>
                  </div>
                );
              })()}

              <button
                type="button"
                onClick={() => persist(entry.metric)}
                disabled={busy !== null || !dirty}
                className="w-full rounded-lg border border-[var(--border)] px-3 py-2 text-xs text-[var(--text-mute)] transition-colors duration-[120ms] hover:border-[var(--border-hi)] hover:text-[var(--text)] disabled:opacity-30"
              >
                {busy === entry.metric
                  ? "Enregistrement…"
                  : dirty
                    ? "Enregistrer"
                    : "À jour"}
              </button>
            </div>
          );
        })}
      </div>

      {result ? (
        <div
          className={`rounded-lg border px-4 py-3 text-sm ${
            result.ok
              ? "border-[var(--primary-dim)]/50 bg-[var(--primary-dim)]/10 text-[var(--primary)]"
              : "border-[var(--red)]/40 bg-[var(--red)]/10 text-[var(--red)]"
          }`}
        >
          {result.message}
          {result.fieldErrors ? (
            <ul className="mt-1 text-xs text-[var(--text-mute)]">
              {Object.values(result.fieldErrors).map((m, i) => (
                <li key={i}>{m[0]}</li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
