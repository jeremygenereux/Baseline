import { activityLabel, type WorkoutBlock } from "@/lib/data/health";
import { formatMinutes } from "@/lib/series";

/**
 * Les séances d'Apple Santé.
 *
 * Elles ne remplacent pas `training_session` du §3 — celle-là consigne
 * l'intention et la charge d'un entraînement planifié. Celles-ci disent ce que
 * la montre a effectivement enregistré, ce qui n'est pas la même chose et
 * mérite d'être lisible à côté.
 */

const nf = new Intl.NumberFormat("fr-CA");
const fr1 = (n: number | null) => (n == null ? "—" : n.toFixed(1).replace(".", ","));

export function WorkoutPanel({ workouts }: { workouts: WorkoutBlock }) {
  if (workouts.total === 0) {
    return (
      <p className="p-5 text-sm text-[var(--text-mute)]">
        Aucune séance importée. Les séances viennent des balises{" "}
        <span className="font-data">Workout</span> de l&apos;export Apple — elles portent
        leurs distances et leurs calories dans des balises imbriquées, que BaseLine lit
        depuis cette version.
      </p>
    );
  }

  return (
    <div className="space-y-6 p-5">
      <WeeklyVolume weekly={workouts.weekly} />

      <div>
        <p className="mb-3 text-xs text-[var(--text-mute)]">Volume par activité</p>
        <div className="space-y-1">
          {workouts.byActivity.slice(0, 12).map((a) => {
            const share = a.minutes / (workouts.byActivity[0]?.minutes || 1);
            return (
              <div key={a.activity} className="flex items-center gap-3">
                <span className="w-40 shrink-0 truncate text-xs">
                  {activityLabel(a.activity)}
                </span>
                <span className="h-2 flex-1 rounded-sm bg-[var(--border)]">
                  <span
                    className="block h-2 rounded-sm bg-[var(--primary)]"
                    style={{ width: `${Math.max(share * 100, 1)}%` }}
                  />
                </span>
                <span className="font-data w-24 shrink-0 text-right text-[11px] text-[var(--text-mute)]">
                  {formatMinutes(a.minutes)}
                </span>
                <span className="font-data w-12 shrink-0 text-right text-[11px] text-[var(--text-faint)]">
                  {nf.format(a.sessions)}×
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <div>
        <p className="mb-2 text-xs text-[var(--text-mute)]">
          {workouts.recent.length} séances les plus récentes sur {nf.format(workouts.total)}
        </p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[620px] text-sm">
            <thead>
              <tr className="text-left text-[var(--text-mute)]">
                <th className="py-2 pr-4 font-normal">Date</th>
                <th className="py-2 pr-4 font-normal">Activité</th>
                <th className="py-2 pr-4 text-right font-normal">Durée</th>
                <th className="py-2 pr-4 text-right font-normal">Distance</th>
                <th className="py-2 pr-4 text-right font-normal">Dépense</th>
                <th className="py-2 text-right font-normal">FC moy / max</th>
              </tr>
            </thead>
            <tbody>
              {workouts.recent.map((w) => (
                <tr key={w.id} className="border-t border-[var(--border)]">
                  <td className="font-data py-2 pr-4 text-xs">
                    {new Date(w.startedAt).toLocaleString("fr-CA", {
                      timeZone: "America/Toronto",
                      dateStyle: "short",
                      timeStyle: "short",
                    })}
                  </td>
                  <td className="py-2 pr-4">{activityLabel(w.activity)}</td>
                  <td className="font-data py-2 pr-4 text-right">
                    {formatMinutes(w.durationMin)}
                  </td>
                  <td className="font-data py-2 pr-4 text-right text-[var(--text-mute)]">
                    {w.distanceKm == null ? "—" : `${fr1(w.distanceKm)} km`}
                  </td>
                  <td className="font-data py-2 pr-4 text-right text-[var(--text-mute)]">
                    {w.energyKcal == null ? "—" : `${nf.format(Math.round(w.energyKcal))} kcal`}
                  </td>
                  <td className="font-data py-2 text-right text-[var(--text-mute)]">
                    {w.avgHr == null && w.maxHr == null
                      ? "—"
                      : `${w.avgHr ?? "—"} / ${w.maxHr ?? "—"}`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function WeeklyVolume({ weekly }: { weekly: WorkoutBlock["weekly"] }) {
  if (weekly.length === 0) return null;
  const max = Math.max(...weekly.map((w) => w.minutes), 1);

  return (
    <div>
      <p className="mb-3 text-xs text-[var(--text-mute)]">
        Volume hebdomadaire · {weekly.length} dernières semaines
      </p>
      <div className="flex h-24 items-end gap-1">
        {weekly.map((w) => (
          <div
            key={w.weekStart}
            className="flex-1 rounded-sm bg-[var(--primary)]"
            style={{ height: `${Math.max((w.minutes / max) * 100, 2)}%` }}
            title={`Semaine du ${w.weekStart} · ${formatMinutes(w.minutes)}`}
          />
        ))}
      </div>
      <div className="font-data mt-1 flex justify-between text-[10px] text-[var(--text-faint)]">
        <span>{weekly[0]?.weekStart}</span>
        <span>{formatMinutes(max)} max</span>
        <span>{weekly[weekly.length - 1]?.weekStart}</span>
      </div>
    </div>
  );
}
