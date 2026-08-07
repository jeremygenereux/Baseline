import Link from "next/link";

import { Card, CardHeader } from "@/components/ui/card";
import { GroinGauge } from "@/components/force/groin-gauge";
import { PeakHistory } from "@/components/force/peak-history";
import { SystemShell } from "@/components/health/system-shell";
import { WorkoutPanel } from "@/components/health/workout-panel";
import { HriHero } from "@/components/today/hri-hero";
import { loadForce } from "@/lib/data/force";
import { loadHealth } from "@/lib/data/health";
import { loadRecovery } from "@/lib/data/recovery";
import { loadSystem } from "@/lib/data/system";
import { loadToday } from "@/lib/data/today";
import { computeHri } from "@/lib/rules/hri";
import { formatMinutes } from "@/lib/series";
import { systemFor } from "@/lib/systems";

export const dynamic = "force-dynamic";

/**
 * Ce que je fais, et ce que ça me coûte.
 *
 * Le HRI vit ici plutôt que sur l'accueil : il mesure la préparation au hockey
 * et exige quatre tests de terrain. À sa place, il a un sens — sur l'accueil, il
 * affichait « — » tous les jours de l'année.
 */
export default async function Entrainement() {
  const today = new Date().toLocaleDateString("en-CA");
  const [snapshot, health, force, recovery, todayData] = await Promise.all([
    loadSystem("entrainement", today),
    loadHealth(today),
    loadForce(),
    loadRecovery(today),
    loadToday(today),
  ]);

  const hri = computeHri(todayData.hriInputs);
  const t = recovery.totals28;

  return (
    <SystemShell
      system={systemFor("entrainement")!}
      snapshot={snapshot}
      before={
        health.workouts.total > 0 ? (
          <Card id="seances">
            <CardHeader
              title="Séances enregistrées"
              aside={`${health.workouts.total}`}
            />
            <WorkoutPanel workouts={health.workouts} />
          </Card>
        ) : (
          <Card id="seances" className="p-5">
            <p className="text-sm text-[var(--text-mute)]">
              Aucune séance importée. Elles viennent des balises{" "}
              <span className="font-data">Workout</span> de l&apos;export Apple.
            </p>
          </Card>
        )
      }
      after={
        <>
          <Card id="force">
            <CardHeader
              title="Force"
              aside={`${force.validCount} valides · ${force.invalidCount} invalides`}
            />
            <div className="space-y-6 p-5">
              {force.tests.length === 0 ? (
                <p className="text-sm text-[var(--text-mute)]">
                  Aucun test isométrique.{" "}
                  <Link href="/saisir?f=isometric" className="text-[var(--primary)] underline">
                    En saisir un
                  </Link>
                  .
                </p>
              ) : (
                <>
                  <GroinGauge ratios={force.groin} />
                  <PeakHistory points={force.imtpHistory} />
                </>
              )}
            </div>
          </Card>

          <Card>
            <CardHeader title="Préparation hockey" aside="HRI · §4.1" />
            <div className="p-5">
              <HriHero hri={hri} />
              <p className="mt-4 text-xs leading-relaxed text-[var(--text-faint)]">
                Ce score exige des tests de terrain récents. Il vit ici plutôt que sur
                l&apos;accueil : sans eux il resterait muet toute l&apos;année, et un
                cadran muet ne dit rien de la journée.
              </p>
            </div>
          </Card>

          <Card id="hockey">
            <CardHeader title="Hockey" aside="matchs et présences" />
            <div className="p-5">
              <Link
                href="/hockey"
                className="inline-block rounded-lg border border-[var(--border)] px-4 py-2 text-sm transition-colors duration-[120ms] hover:border-[var(--primary)]"
              >
                Saison, matchs et présences →
              </Link>
            </div>
          </Card>

          <Card id="recuperation">
            <CardHeader
              title="Récupération"
              aside={`${recovery.daysLogged28} jours sur 28`}
            />
            <div className="p-5">
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
                <Total label="Spa" min={t.spaMin} />
                <Total label="Sauna" min={t.saunaMin} />
                <Total label="Lumière rouge" min={t.pbmMin} />
                <Total label="Percussion" min={t.hypervoltMin} />
                <Total label="Mobilité" min={t.mobilityMin} />
              </div>
              <Link
                href="/saisir?f=recovery"
                className="mt-4 inline-block text-xs text-[var(--primary)] underline"
              >
                Consigner une soirée
              </Link>
            </div>
          </Card>
        </>
      }
    />
  );
}

function Total({ label, min }: { label: string; min: number }) {
  return (
    <div>
      <p className="text-[10px] tracking-wide text-[var(--text-faint)] uppercase">{label}</p>
      <p className="font-data mt-1 text-lg">{min > 0 ? formatMinutes(min) : "—"}</p>
    </div>
  );
}
