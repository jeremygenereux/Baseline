import { Q_THRESHOLD } from "@/lib/rules/correlation";
import type { Finding, Verdict } from "@/lib/rules/links";

/**
 * Un lien, tel qu'on ose l'annoncer.
 *
 * Chaque ligne porte son incertitude : le nombre de jours, l'intervalle de
 * confiance et la valeur q corrigée. Un coefficient seul se lirait comme un
 * fait ; accompagné, il se lit comme une mesure.
 */

const VERDICT_STYLE: Record<Verdict, { color: string; label: string }> = {
  retenu: { color: "var(--primary)", label: "retenu" },
  contraire: { color: "var(--amber)", label: "contraire à l'attendu" },
  "non concluant": { color: "var(--text-faint)", label: "non concluant" },
  "données insuffisantes": { color: "var(--text-faint)", label: "données insuffisantes" },
};

const fr = (n: number, digits = 2) => n.toFixed(digits).replace(".", ",");

export function FindingRow({ finding }: { finding: Finding }) {
  const { hypothesis: h, association: a } = finding;
  const style = VERDICT_STYLE[finding.verdict];
  const strong = finding.verdict === "retenu" || finding.verdict === "contraire";

  return (
    <div
      className={`rounded-lg border p-4 ${
        strong ? "border-[var(--border-hi)]" : "border-[var(--border)]"
      }`}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-sm">
          {h.fromLabel}
          <span className="mx-2 text-[var(--text-faint)]">
            {h.lagDays > 0 ? `→ J+${h.lagDays} →` : "→"}
          </span>
          {h.toLabel}
        </p>
        <span className="font-data text-[11px]" style={{ color: style.color }}>
          {style.label}
        </span>
      </div>

      <p className="mt-2 text-xs leading-relaxed text-[var(--text-mute)]">
        {finding.sentence}
      </p>

      {a != null ? (
        <>
          {strong ? <Gauge rho={a.rho} ci={a.ci} /> : null}
          <div className="font-data mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[10px] text-[var(--text-faint)]">
            <span>ρ {fr(a.rho)}</span>
            {a.ci ? (
              <span>
                IC 95 % {fr(a.ci[0])} à {fr(a.ci[1])}
              </span>
            ) : null}
            <span>n {a.n}</span>
            <span>
              q {fr(a.q ?? 1, 3)}
              {(a.q ?? 1) < Q_THRESHOLD ? "" : ` (seuil ${fr(Q_THRESHOLD, 2)})`}
            </span>
            <span>{a.strength}</span>
          </div>
        </>
      ) : null}

      <details className="mt-2">
        <summary className="cursor-pointer text-[11px] text-[var(--text-faint)]">
          Pourquoi cette hypothèse
        </summary>
        <p className="mt-1 text-xs leading-relaxed text-[var(--text-mute)]">{h.rationale}</p>
        <p className="mt-1 text-[11px] text-[var(--text-faint)]">
          Attendu : {h.expected}
          {h.lagDays > 0 ? ` · effet cherché ${h.lagDays} jour${h.lagDays > 1 ? "s" : ""} plus tard` : ""}
        </p>
      </details>
    </div>
  );
}

/**
 * L'intervalle de confiance, dessiné.
 *
 * C'est la représentation qui empêche de sur-lire un coefficient : quand la
 * barre traverse le zéro, on voit d'un coup d'œil que le sens même du lien
 * n'est pas établi.
 */
function Gauge({ rho, ci }: { rho: number; ci: [number, number] | null }) {
  const toX = (r: number) => ((r + 1) / 2) * 100;

  return (
    <svg
      viewBox="0 0 100 12"
      preserveAspectRatio="none"
      className="mt-3 h-3 w-full"
      role="img"
      aria-label={`Coefficient ${rho.toFixed(2)}${ci ? `, intervalle ${ci[0].toFixed(2)} à ${ci[1].toFixed(2)}` : ""}`}
    >
      <line x1="0" x2="100" y1="6" y2="6" stroke="var(--border)" strokeWidth="1" />
      <line x1="50" x2="50" y1="1" y2="11" stroke="var(--border-hi)" strokeWidth="1" />
      {ci ? (
        <rect
          x={toX(Math.min(ci[0], ci[1]))}
          y="4"
          width={Math.max(Math.abs(toX(ci[1]) - toX(ci[0])), 0.6)}
          height="4"
          fill="var(--primary-dim)"
          opacity="0.45"
        />
      ) : null}
      <circle cx={toX(rho)} cy="6" r="2" fill="var(--primary)" />
    </svg>
  );
}
