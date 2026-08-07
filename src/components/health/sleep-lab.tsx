import type { SleepBlock } from "@/lib/data/health";
import { formatHour, formatMinutes } from "@/lib/series";

/**
 * Le sommeil ne se résume pas à une durée.
 *
 * Deux représentations, parce qu'elles disent deux choses différentes :
 * l'empilement des phases dit la qualité d'une nuit, le nuage des couchers dit
 * la régularité — et c'est la régularité qui bouge le plus vite quand la vie
 * déraille.
 */

/**
 * Quatre phases, quatre tons distincts. Le sommeil léger prend l'ardoise :
 * c'est la phase la plus longue, et lui donner du vert la rendrait plus
 * saillante que le sommeil profond, qui est ce qu'on cherche à voir.
 */
const STAGES = [
  { key: "deepMin", label: "Profond", color: "var(--primary)" },
  { key: "remMin", label: "Paradoxal", color: "var(--primary-dim)" },
  { key: "coreMin", label: "Léger", color: "var(--text-faint)" },
  { key: "awakeMin", label: "Éveillé", color: "var(--amber)" },
] as const;

const fr0 = (n: number | null) => (n == null ? "—" : Math.round(n).toString());
const fr1 = (n: number | null) => (n == null ? "—" : n.toFixed(1).replace(".", ","));

export function SleepLab({ sleep }: { sleep: SleepBlock }) {
  if (sleep.nights.length === 0) {
    return (
      <p className="p-5 text-sm text-[var(--text-mute)]">
        Aucune nuit enregistrée sur la fenêtre. Le sommeil arrive par l&apos;import Apple
        Santé, à condition que la montre soit portée la nuit.
      </p>
    );
  }

  const nights = sleep.nights.slice(-60);

  return (
    <div className="space-y-6 p-5">
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
        <Stat label="Moyenne 7 j" value={formatMinutes(sleep.mean7Min)} />
        <Stat label="Moyenne 28 j" value={formatMinutes(sleep.mean28Min)} />
        <Stat label="Profond 28 j" value={`${fr1(sleep.deepShare28)} %`} />
        <Stat label="Paradoxal 28 j" value={`${fr1(sleep.remShare28)} %`} />
        <Stat
          label="Régularité"
          value={sleep.regularityMin == null ? "—" : `± ${fr0(sleep.regularityMin)} min`}
          tone={sleep.regularityMin != null && sleep.regularityMin > 60 ? "amber" : "default"}
        />
      </div>

      <div>
        <div className="mb-3 flex flex-wrap gap-4">
          {STAGES.map((s) => (
            <span key={s.key} className="flex items-center gap-2 text-xs text-[var(--text-mute)]">
              <span aria-hidden className="inline-block h-2 w-2 rounded-sm" style={{ background: s.color }} />
              {s.label}
            </span>
          ))}
        </div>
        <StageBars nights={nights} />
      </div>

      <div>
        <p className="mb-1 text-xs text-[var(--text-mute)]">
          Heure de coucher et de lever, nuit par nuit
        </p>
        <p className="mb-3 text-xs leading-relaxed text-[var(--text-faint)]">
          Coucher moyen {formatHour(sleep.meanBedtime)}, écart-type{" "}
          {sleep.regularityMin == null ? "—" : `${fr0(sleep.regularityMin)} min`}. Le calcul
          replie les heures autour de minuit : 23 h 50 puis 0 h 10, c&apos;est vingt minutes
          d&apos;écart, pas vingt-trois heures.
        </p>
        <BedtimeChart nights={nights} />
      </div>
    </div>
  );
}

/** Empilement des phases, une barre par nuit. */
function StageBars({ nights }: { nights: SleepBlock["nights"] }) {
  const maxMin = Math.max(...nights.map((n) => n.totalMin + n.awakeMin), 480);
  const W = Math.max(nights.length * 8, 100);
  const H = 120;
  const barW = W / nights.length;

  return (
    <div className="overflow-x-auto">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        className="h-32 w-full min-w-[480px]"
        role="img"
        aria-label={`Phases de sommeil sur ${nights.length} nuits`}
      >
        {/* Repère des 8 h — la cible usuelle, tracée pour situer sans juger. */}
        <line
          x1="0"
          x2={W}
          y1={H - (480 / maxMin) * H}
          y2={H - (480 / maxMin) * H}
          stroke="var(--border)"
          strokeDasharray="2 3"
          vectorEffect="non-scaling-stroke"
        />
        {nights.map((n, i) => {
          let y = H;
          return (
            <g key={n.day}>
              {STAGES.map((s) => {
                const minutes = n[s.key];
                if (minutes <= 0) return null;
                const h = (minutes / maxMin) * H;
                y -= h;
                return (
                  <rect
                    key={s.key}
                    x={i * barW}
                    y={y}
                    width={Math.max(barW - 1, 0.5)}
                    height={h}
                    fill={s.color}
                  />
                );
              })}
              <title>
                {n.day} · {formatMinutes(n.totalMin)} dont {formatMinutes(n.deepMin)} profond
              </title>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

/**
 * Couchers et levers sur un axe de 18 h à 12 h — la fenêtre où une nuit se
 * déroule vraiment. Un axe de minuit à minuit couperait chaque nuit en deux.
 */
function BedtimeChart({ nights }: { nights: SleepBlock["nights"] }) {
  const AXIS_START = 18;
  const AXIS_HOURS = 18; // 18 h → 12 h le lendemain
  const W = Math.max(nights.length * 8, 100);
  const H = 100;

  const toY = (hour: number) => {
    const shifted = hour < AXIS_START ? hour + 24 : hour;
    return ((shifted - AXIS_START) / AXIS_HOURS) * H;
  };

  const withTimes = nights.filter((n) => n.bedtimeHour != null && n.wakeHour != null);
  if (withTimes.length === 0) {
    return (
      <p className="text-xs text-[var(--text-faint)]">
        Aucune heure de coucher enregistrée sur la fenêtre.
      </p>
    );
  }

  const barW = W / nights.length;

  return (
    <div className="overflow-x-auto">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        className="h-28 w-full min-w-[480px]"
        role="img"
        aria-label="Heures de coucher et de lever"
      >
        {[20, 22, 0, 2, 4, 6, 8].map((h) => (
          <line
            key={h}
            x1="0"
            x2={W}
            y1={toY(h)}
            y2={toY(h)}
            stroke="var(--border)"
            strokeDasharray={h === 0 ? "none" : "2 4"}
            vectorEffect="non-scaling-stroke"
          />
        ))}
        {nights.map((n, i) =>
          n.bedtimeHour == null || n.wakeHour == null ? null : (
            <g key={n.day}>
              <line
                x1={i * barW + barW / 2}
                x2={i * barW + barW / 2}
                y1={toY(n.bedtimeHour)}
                y2={toY(n.wakeHour)}
                stroke="var(--primary)"
                strokeWidth="3"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
              />
              <title>
                {n.day} · couché {formatHour(n.bedtimeHour)}, levé {formatHour(n.wakeHour)}
              </title>
            </g>
          ),
        )}
      </svg>
      <div className="font-data mt-1 flex justify-between text-[10px] text-[var(--text-faint)]">
        <span>18 h</span>
        <span>minuit</span>
        <span>12 h</span>
      </div>
    </div>
  );
}

function Stat({
  label,
  value,
  tone = "default",
}: {
  label: string;
  value: string;
  tone?: "default" | "amber";
}) {
  return (
    <div>
      <p className="text-[10px] tracking-wide text-[var(--text-faint)] uppercase">{label}</p>
      <p className={`font-data mt-1 text-lg ${tone === "amber" ? "text-[var(--amber)]" : ""}`}>
        {value}
      </p>
    </div>
  );
}
