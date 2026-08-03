import { fr } from "@/lib/rules/validity";
import { ALERT_THRESHOLDS } from "@/lib/rules/alerts";
import type { AsymmetryRow } from "@/lib/data/force";

/**
 * §6.3 — comparateur d'asymétrie : force isométrique G/D **et** masse
 * musculaire segmentaire G/D côte à côte.
 *
 * « C'est exactement ce croisement qui a révélé que l'asymétrie de 23 % du
 * 1er août était un artefact : la jambe faible avait 2 % de muscle en plus. »
 */
export function AsymmetryCompare({ rows }: { rows: AsymmetryRow[] }) {
  // Une contradiction entre instruments : le côté fort en force n'est pas le
  // côté fort en masse. C'est le signal que le croisement existe pour donner.
  const force = rows.find((r) => r.unit === "N" && r.stronger);
  const legMass = rows.find((r) => r.label.startsWith("Jambe") && r.stronger);
  const contradiction =
    force && legMass && force.stronger !== legMass.stronger ? { force, legMass } : null;

  return (
    <div className="space-y-4">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[440px] text-sm">
          <thead>
            <tr className="text-left text-[var(--text-mute)]">
              <th className="pb-3 font-normal">Mesure</th>
              <th className="pb-3 text-right font-normal">Gauche</th>
              <th className="pb-3 text-right font-normal">Droite</th>
              <th className="pb-3 text-right font-normal">Écart</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const notable =
                row.pct != null && row.pct > ALERT_THRESHOLDS.KNEE_ASYM_MAX_PCT;
              // §5 — une mesure invalide s'affiche barrée avec son motif.
              const struck = row.fromInvalid
                ? "line-through decoration-[var(--red)] text-[var(--text-mute)]"
                : "";
              return (
                <tr key={row.label} className="border-t border-[var(--border)]">
                  <td className="py-3">
                    {row.label}
                    {row.fromInvalid ? (
                      <span className="font-data mt-0.5 block text-[11px] text-[var(--red)]">
                        {row.invalidFlags.join(", ")}
                      </span>
                    ) : null}
                  </td>
                  <td
                    className={`font-data py-3 text-right ${struck} ${
                      !row.fromInvalid && row.stronger === "left" ? "text-[var(--primary)]" : ""
                    }`}
                  >
                    {row.left == null ? "—" : `${fr(row.left, row.unit === "N" ? 0 : 2)} ${row.unit}`}
                  </td>
                  <td
                    className={`font-data py-3 text-right ${struck} ${
                      !row.fromInvalid && row.stronger === "right" ? "text-[var(--primary)]" : ""
                    }`}
                  >
                    {row.right == null ? "—" : `${fr(row.right, row.unit === "N" ? 0 : 2)} ${row.unit}`}
                  </td>
                  <td
                    className={`font-data py-3 text-right ${struck} ${
                      !row.fromInvalid && notable
                        ? "text-[var(--amber)]"
                        : "text-[var(--text-mute)]"
                    }`}
                  >
                    {row.pct == null ? "—" : `${fr(row.pct, 1)} %`}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {contradiction ? (
        <div className="card card--alert-amber p-4">
          <p className="text-sm text-[var(--amber)]">Les deux instruments se contredisent</p>
          <p className="mt-1 text-xs leading-relaxed text-[var(--text-mute)]">
            Le côté le plus faible en force isométrique ({fr(contradiction.force.pct ?? 0, 1)} %
            d&apos;écart) est le côté le plus musclé (
            {fr(contradiction.legMass.pct ?? 0, 1)} % d&apos;écart en sens inverse). Une
            asymétrie de force sans asymétrie de masse est plus souvent un artefact de
            positionnement qu&apos;un déficit réel — vérifier le montage avant de conclure.
          </p>
          {contradiction.force.fromInvalid ? (
            <p className="mt-2 text-xs text-[var(--red)]">
              À ne pas trancher sur ces chiffres : le test de force est invalide (
              {contradiction.force.invalidFlags.join(", ")}). Refaire l&apos;essai dans les
              règles avant d&apos;en conclure quoi que ce soit.
            </p>
          ) : null}
        </div>
      ) : null}

      <p className="text-xs leading-relaxed text-[var(--text-faint)]">
        Une asymétrie de force ne se lit jamais seule. Croisée avec la masse musculaire
        segmentaire, elle dit si le déficit est réel ou si c&apos;est le test qui a bougé.
      </p>
    </div>
  );
}
