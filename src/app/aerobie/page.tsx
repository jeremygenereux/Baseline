import Link from "next/link";

import { HrZones } from "@/components/aerobic/hr-zones";
import { Vo2maxSplit } from "@/components/aerobic/vo2max-split";
import { Card, CardHeader } from "@/components/ui/card";
import { loadAerobic } from "@/lib/data/aerobic";
import { absoluteFrom } from "@/lib/rules/vo2max";
import { fr } from "@/lib/rules/validity";
import { HRI, daysBetween } from "@/lib/rules/hri";

export const dynamic = "force-dynamic";

const PROTOCOL_LABELS: Record<string, string> = {
  leger20m: "Léger 20 m",
  "30-15ift": "30-15 IFT",
  cpet: "CPET",
  field: "Terrain",
};

export default async function Aerobie() {
  const today = new Date().toLocaleDateString("en-CA");
  const { profile, tests, zones, decomposition, decompositionFromInvalid, decompositionFlags } =
    await loadAerobic();

  const valid = tests.filter((t) => t.isValid);
  const latestValid = valid.find((t) => t.vo2maxRel != null) ?? null;

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 space-y-4 px-4 py-8 sm:px-6">
      <header className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="font-display text-2xl tracking-tight">Aérobie</h1>
        <p className="font-data text-xs text-[var(--text-mute)]">
          {tests.length} test{tests.length > 1 ? "s" : ""} ·{" "}
          <span className="text-[var(--red)]">
            {tests.length - valid.length} invalide{tests.length - valid.length > 1 ? "s" : ""}
          </span>
        </p>
      </header>

      {tests.length === 0 ? (
        <Card className="p-6">
          <p className="text-sm text-[var(--text-mute)]">
            Aucun test aérobie.{" "}
            <Link href="/saisir?f=aerobic" className="text-[var(--primary)] underline">
              En saisir un
            </Link>
            .
          </p>
        </Card>
      ) : null}

      <Card>
        <CardHeader title="VO₂max" aside="relatif et absolu, toujours ensemble" />
        <div className="p-5">
          <Vo2maxSplit
            decomposition={decomposition}
            fromInvalid={decompositionFromInvalid}
            flags={decompositionFlags}
          />
        </div>
      </Card>

      <Card>
        <CardHeader
          title="Cible pré-saison"
          aside={`${HRI.AEROBIC_TARGET_REL} mL/kg/min`}
        />
        <div className="p-5">
          {latestValid?.vo2maxRel == null ? (
            <p className="text-sm text-[var(--text-mute)]">
              Aucun test valide porteur d&apos;un VO₂max. La composante aérobie du HRI
              reste neutralisée tant qu&apos;il n&apos;y en a pas.
            </p>
          ) : (
            (() => {
              const ratio = latestValid.vo2maxRel / HRI.AEROBIC_TARGET_REL;
              const pct = Math.min(100, ratio * 100);
              // Même règle de péremption que le HRI (§4.1) : sinon l'écran
              // annonce « 100 % de la cible » pendant que le HRI neutralise la
              // même mesure. Deux verdicts contradictoires sur une seule donnée.
              const ageDays = daysBetween(latestValid.day, today);
              const stale = ageDays > HRI.STALE_AFTER_DAYS;
              return (
                <div className="space-y-3">
                  <div className="flex items-baseline justify-between gap-3">
                    <span
                      className={`font-data text-2xl ${stale ? "text-[var(--text-mute)]" : ""}`}
                    >
                      {fr(latestValid.vo2maxRel, 1)}
                      <span className="ml-1 text-xs text-[var(--text-faint)]">
                        mL/kg/min
                      </span>
                    </span>
                    <span
                      className={`font-data text-sm ${
                        stale ? "text-[var(--amber)]" : "text-[var(--text-mute)]"
                      }`}
                    >
                      {stale ? "mesure périmée" : `${Math.round(pct)} % de la cible`}
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-[var(--surface-hi)]">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${pct}%`,
                        background: stale
                          ? "var(--text-faint)"
                          : "var(--primary-dim)",
                      }}
                    />
                  </div>
                  <p className="text-xs text-[var(--text-faint)]">
                    Mesuré le {latestValid.day} · {PROTOCOL_LABELS[latestValid.protocol]}
                    {stale ? ` · il y a ${ageDays} jours` : ""}
                  </p>
                  {stale ? (
                    <p className="text-xs leading-relaxed text-[var(--amber)]">
                      Au-delà de {HRI.STALE_AFTER_DAYS} jours, cette mesure ne dit plus ta
                      capacité actuelle : la composante aérobie du HRI est neutralisée pour
                      la même raison.
                    </p>
                  ) : null}
                </div>
              );
            })()
          )}
        </div>
      </Card>

      <Card>
        <CardHeader title="Zones de fréquence cardiaque" />
        <div className="p-5">
          <HrZones
            zones={zones}
            hrMax={profile.hrMax}
            hrMaxIsDefault={profile.hrMaxIsDefault}
            vt1Hr={profile.vt1Hr}
            z2CeilingHr={profile.z2CeilingHr}
          />
        </div>
      </Card>

      <Card>
        <CardHeader title="Historique des tests" aside={`${tests.length}`} />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-sm">
            <thead>
              <tr className="text-left text-[var(--text-mute)]">
                <th className="px-5 py-3 font-normal">Date</th>
                <th className="px-5 py-3 font-normal">Protocole</th>
                <th className="px-5 py-3 text-right font-normal">Palier</th>
                <th className="px-5 py-3 text-right font-normal">Relatif</th>
                <th className="px-5 py-3 text-right font-normal">Absolu</th>
                <th className="px-5 py-3 text-right font-normal">Poids</th>
                <th className="px-5 py-3 text-right font-normal">FC max</th>
                <th className="px-5 py-3 font-normal">Validité</th>
              </tr>
            </thead>
            <tbody>
              {tests.map((t) => {
                const struck = t.isValid
                  ? ""
                  : "line-through decoration-[var(--red)] text-[var(--text-mute)]";
                const abs = absoluteFrom(t);
                return (
                  <tr key={t.id} className="border-t border-[var(--border)]">
                    <td className="font-data px-5 py-3 text-xs">{t.day}</td>
                    <td className={`px-5 py-3 ${struck}`}>
                      {PROTOCOL_LABELS[t.protocol] ?? t.protocol}
                    </td>
                    <td className="font-data px-5 py-3 text-right text-[var(--text-mute)]">
                      {t.stageReached == null ? "—" : fr(t.stageReached, 1)}
                    </td>
                    <td className={`font-data px-5 py-3 text-right ${struck}`}>
                      {t.vo2maxRel == null ? "—" : fr(t.vo2maxRel, 1)}
                    </td>
                    <td className={`font-data px-5 py-3 text-right ${struck}`}>
                      {abs == null ? "—" : abs}
                      {t.vo2maxAbsMeasured != null ? (
                        <span
                          className="ml-1 text-[10px] text-[var(--primary)]"
                          title="Mesuré directement au labo, pas recalculé"
                        >
                          ●
                        </span>
                      ) : null}
                    </td>
                    <td className="font-data px-5 py-3 text-right text-[var(--text-mute)]">
                      {fr(t.bodyweightKg, 1)}
                    </td>
                    <td className="font-data px-5 py-3 text-right text-[var(--text-mute)]">
                      {t.hrMaxObserved ?? "—"}
                    </td>
                    <td className="px-5 py-3">
                      {t.isValid ? (
                        <span className="font-data text-xs text-[var(--primary)]">valide</span>
                      ) : (
                        <span className="font-data text-xs text-[var(--red)]">
                          {t.validityFlags.join(", ")}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="px-5 pb-4 text-xs text-[var(--text-faint)]">
          Le point vert marque un absolu <span className="text-[var(--primary)]">mesuré</span>{" "}
          au laboratoire. Sans lui, l&apos;absolu est le produit du relatif par le poids —
          soit quelques mL/min d&apos;écart, assez pour fausser une comparaison.
        </p>
      </Card>
    </main>
  );
}
