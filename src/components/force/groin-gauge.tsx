import { fr } from "@/lib/rules/validity";
import { ALERT_THRESHOLDS } from "@/lib/rules/alerts";
import type { GroinRatio } from "@/lib/data/force";

/**
 * §6.3 — jauge ADD/ABD par jambe. Rouge < 80 %, ambre 80-95 %, vert ≥ 95 %,
 * avec la ligne de seuil marquée à 80 % et la citation Tyler 2001.
 */

const MIN = 0.6;
const MAX = 1.2;
const THRESHOLD = ALERT_THRESHOLDS.GROIN_RATIO_MIN; // 0,80
const GOOD = 0.95;

const position = (value: number) =>
  Math.min(100, Math.max(0, ((value - MIN) / (MAX - MIN)) * 100));

function toneFor(ratio: number) {
  if (ratio < THRESHOLD) return { color: "var(--red)", label: "Risque élevé" };
  if (ratio < GOOD) return { color: "var(--amber)", label: "À surveiller" };
  return { color: "var(--primary)", label: "Dans la cible" };
}

export function GroinGauge({ ratios }: { ratios: GroinRatio[] }) {
  return (
    <div className="space-y-6">
      {ratios.map((r) => {
        const tone = r.ratio == null ? null : toneFor(r.ratio);
        return (
          <div key={r.side} className="space-y-2">
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-sm">
                Jambe {r.side === "left" ? "gauche" : "droite"}
              </span>
              <span className="font-data text-lg" style={{ color: tone?.color }}>
                {r.ratio == null ? "—" : fr(r.ratio, 2)}
                {tone ? (
                  <span className="ml-2 text-xs">{tone.label}</span>
                ) : (
                  <span className="ml-2 text-xs text-[var(--text-faint)]">non mesuré</span>
                )}
              </span>
            </div>

            <div className="relative h-8 overflow-hidden rounded-lg border border-[var(--border)]">
              {/* Zones colorées */}
              <div
                className="absolute inset-y-0 left-0"
                style={{
                  width: `${position(THRESHOLD)}%`,
                  background: "rgba(255,77,77,0.22)",
                }}
              />
              <div
                className="absolute inset-y-0"
                style={{
                  left: `${position(THRESHOLD)}%`,
                  width: `${position(GOOD) - position(THRESHOLD)}%`,
                  background: "rgba(255,176,32,0.20)",
                }}
              />
              <div
                className="absolute inset-y-0"
                style={{
                  left: `${position(GOOD)}%`,
                  right: 0,
                  background: "rgba(0,232,123,0.18)",
                }}
              />

              {/* Ligne de seuil à 80 % */}
              <div
                className="absolute inset-y-0 w-px"
                style={{ left: `${position(THRESHOLD)}%`, background: "var(--red)" }}
              />

              {/* Valeur mesurée */}
              {r.ratio != null ? (
                <div
                  className="absolute inset-y-0 w-[3px]"
                  style={{
                    left: `${position(r.ratio)}%`,
                    background: tone!.color,
                    boxShadow: `0 0 10px ${tone!.color}`,
                  }}
                />
              ) : null}
            </div>

            <div className="font-data flex justify-between text-[10px] text-[var(--text-faint)]">
              <span>0,60</span>
              <span className="text-[var(--red)]">seuil 0,80</span>
              <span>1,20</span>
            </div>

            {r.addN != null && r.abdN != null ? (
              <p className="font-data text-xs text-[var(--text-mute)]">
                ADD {Math.round(r.addN)} N ÷ ABD {Math.round(r.abdN)} N
                {r.measuredOn ? ` · ${r.measuredOn}` : ""}
              </p>
            ) : (
              <p className="text-xs text-[var(--text-faint)]">
                Il faut un test d&apos;adduction ET d&apos;abduction valides de ce côté.
              </p>
            )}
          </div>
        );
      })}

      <p className="border-t border-[var(--border)] pt-4 text-xs leading-relaxed text-[var(--text-mute)]">
        Sous 80 %, le risque de claquage aux adducteurs est ~17× supérieur.
        <span className="mt-1 block text-[var(--text-faint)]">
          Tyler et coll., 2001, <em>Am J Sports Med</em> — joueurs LNH.
        </span>
      </p>
    </div>
  );
}
