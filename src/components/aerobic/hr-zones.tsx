import { fr } from "@/lib/rules/validity";
import type { HrZone } from "@/lib/data/aerobic";

/**
 * §6.5 — table des zones FC calibrées sur la FC max mesurée et le VT1, avec
 * un avertissement permanent si la FC max du profil est encore à sa valeur
 * par défaut.
 */
export function HrZones({
  zones,
  hrMax,
  hrMaxIsDefault,
  vt1Hr,
  z2CeilingHr,
}: {
  zones: HrZone[];
  hrMax: number | null;
  hrMaxIsDefault: boolean;
  vt1Hr: number | null;
  z2CeilingHr: number | null;
}) {
  return (
    <div className="space-y-4">
      {hrMaxIsDefault ? (
        <div className="card card--alert-amber p-4">
          <p className="text-sm text-[var(--amber)]">
            FC max encore à sa valeur par défaut
          </p>
          <p className="mt-1 text-xs text-[var(--text-mute)]">
            Toutes les zones ci-dessous en découlent, et la porte de validité V_HRMAX
            aussi. Une FC max estimée par 220 − âge se trompe couramment de 10 à 20 bpm.
          </p>
        </div>
      ) : (
        <p className="text-xs text-[var(--text-mute)]">
          Zones calibrées sur une FC max <span className="text-[var(--text)]">mesurée</span>{" "}
          de <span className="font-data">{hrMax ?? "—"}</span> bpm
          {vt1Hr ? (
            <>
              {" "}
              et un seuil ventilatoire à <span className="font-data">{vt1Hr}</span> bpm.
            </>
          ) : (
            "."
          )}
        </p>
      )}

      {zones.length === 0 ? (
        <p className="text-sm text-[var(--text-faint)]">
          Aucune zone enregistrée. Le seed les crée à partir du profil.
        </p>
      ) : (
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-[var(--text-mute)]">
              <th className="pb-3 font-normal">Zone</th>
              <th className="pb-3 text-right font-normal">Plage</th>
              <th className="pb-3 text-right font-normal">% FC max</th>
              <th className="pb-3 pl-4 font-normal">Usage</th>
            </tr>
          </thead>
          <tbody>
            {zones.map((z) => {
              const isZ2 = z.zone === "Z2";
              const pctLo = hrMax ? (z.hrMin / hrMax) * 100 : null;
              const pctHi = hrMax ? (z.hrMax / hrMax) * 100 : null;
              return (
                <tr
                  key={z.zone}
                  className={`border-t border-[var(--border)] ${
                    isZ2 ? "bg-[var(--primary-dim)]/8" : ""
                  }`}
                >
                  <td className="font-data py-3">
                    <span className={isZ2 ? "text-[var(--primary)]" : ""}>{z.zone}</span>
                  </td>
                  <td className="font-data py-3 text-right">
                    {z.hrMin}–{z.hrMax}
                    <span className="ml-1 text-xs text-[var(--text-faint)]">bpm</span>
                  </td>
                  <td className="font-data py-3 text-right text-[var(--text-mute)]">
                    {pctLo == null || pctHi == null
                      ? "—"
                      : `${Math.round(pctLo)}–${Math.round(pctHi)} %`}
                  </td>
                  <td className="py-3 pl-4 text-xs text-[var(--text-mute)]">
                    {z.purpose ?? "—"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}

      {z2CeilingHr ? (
        <p className="text-xs leading-relaxed text-[var(--text-faint)]">
          Plafond Z2 strict à <span className="font-data text-[var(--primary)]">{z2CeilingHr}</span>{" "}
          bpm — au-dessus, la séance cesse d&apos;être du travail de base, quelle que soit
          la sensation.
          {vt1Hr && hrMax ? (
            <>
              {" "}
              Le VT1 à {vt1Hr} bpm tombe à {fr((vt1Hr / hrMax) * 100, 0)} % de la FC max.
            </>
          ) : null}
        </p>
      ) : null}
    </div>
  );
}
