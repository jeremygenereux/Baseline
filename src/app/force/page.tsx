import Link from "next/link";

import { AsymmetryCompare } from "@/components/force/asymmetry-compare";
import { ForceTimeChart } from "@/components/force/force-time-chart";
import { GroinGauge } from "@/components/force/groin-gauge";
import { PeakHistory } from "@/components/force/peak-history";
import { VoltraPanel } from "@/components/force/voltra-panel";
import { Card, CardHeader } from "@/components/ui/card";
import { loadForce } from "@/lib/data/force";
import { fr } from "@/lib/rules/validity";

export const dynamic = "force-dynamic";

export default async function Force() {
  const force = await loadForce();
  // §8 — le pont n'existe qu'en local ; sans le drapeau, pas de panneau.
  const bridgeEnabled = process.env.VOLTRA_BRIDGE_ENABLED === "1" && !process.env.VERCEL;

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 space-y-4 px-4 py-8 sm:px-6">
      <header className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="font-display text-2xl tracking-tight">Force</h1>
        <p className="font-data text-xs text-[var(--text-mute)]">
          {force.validCount} essai{force.validCount > 1 ? "s" : ""} valide
          {force.validCount > 1 ? "s" : ""} ·{" "}
          <span className="text-[var(--red)]">{force.invalidCount} invalide
          {force.invalidCount > 1 ? "s" : ""}</span>
        </p>
      </header>

      {force.tests.length === 0 ? (
        <Card className="p-6">
          <p className="text-sm text-[var(--text-mute)]">
            Aucun test isométrique.{" "}
            <Link href="/saisir?f=isometric" className="text-[var(--primary)] underline">
              En saisir un
            </Link>
            .
          </p>
        </Card>
      ) : null}

      {bridgeEnabled ? <VoltraPanel /> : null}

      <Card>
        <CardHeader title="Ratio adducteurs / abducteurs" aside="cible ≥ 0,95" />
        <div className="p-5">
          <GroinGauge ratios={force.groin} />
        </div>
      </Card>

      <Card>
        <CardHeader title="Courbes force-temps" aside="vert valide · rouge invalide" />
        <div className="p-5">
          <ForceTimeChart tests={force.tests} />
        </div>
      </Card>

      <Card>
        <CardHeader title="Historique du pic IMTP" aside="moyenne 21 j · seuil 85 %" />
        <div className="p-5">
          <PeakHistory points={force.imtpHistory} />
        </div>
      </Card>

      <Card>
        <CardHeader title="Comparateur d'asymétrie" aside="force vs masse segmentaire" />
        <div className="p-5">
          <AsymmetryCompare rows={force.asymmetries} />
        </div>
      </Card>

      <Card>
        <CardHeader title="Essais enregistrés" aside={`${force.tests.length} au total`} />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[620px] text-sm">
            <thead>
              <tr className="text-left text-[var(--text-mute)]">
                <th className="px-5 py-3 font-normal">Date</th>
                <th className="px-5 py-3 font-normal">Test</th>
                <th className="px-5 py-3 text-right font-normal">Pic</th>
                <th className="px-5 py-3 text-right font-normal">TTP</th>
                <th className="px-5 py-3 text-right font-normal">Impulsion</th>
                <th className="px-5 py-3 font-normal">Validité</th>
              </tr>
            </thead>
            <tbody>
              {force.tests.map((t) => (
                <tr key={t.id} className="border-t border-[var(--border)]">
                  <td className="font-data px-5 py-3 text-xs">{t.day}</td>
                  <td className="px-5 py-3">
                    <span className={t.isValid ? "" : "line-through decoration-[var(--red)]"}>
                      {t.testType} · {t.side}
                    </span>
                  </td>
                  <td
                    className={`font-data px-5 py-3 text-right ${
                      t.isValid ? "" : "text-[var(--text-mute)] line-through decoration-[var(--red)]"
                    }`}
                  >
                    {Math.round(t.peakForceN)} N
                  </td>
                  <td className="font-data px-5 py-3 text-right text-[var(--text-mute)]">
                    {t.timeToPeakS == null ? "—" : `${fr(t.timeToPeakS, 2)} s`}
                  </td>
                  <td className="font-data px-5 py-3 text-right text-[var(--text-mute)]">
                    {t.impulse100ms == null ? "—" : `${fr(t.impulse100ms, 2)} N·s`}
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
              ))}
            </tbody>
          </table>
        </div>
      </Card>


    </main>
  );
}
