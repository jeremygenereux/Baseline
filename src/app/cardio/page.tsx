import Link from "next/link";

import { Card, CardHeader } from "@/components/ui/card";
import { HrZones } from "@/components/aerobic/hr-zones";
import { Vo2maxSplit } from "@/components/aerobic/vo2max-split";
import { SystemShell } from "@/components/health/system-shell";
import { loadAerobic } from "@/lib/data/aerobic";
import { loadSystem } from "@/lib/data/system";
import { systemFor } from "@/lib/systems";

export const dynamic = "force-dynamic";

/**
 * Cœur, vaisseaux, souffle.
 *
 * La capacité aérobie y est absorbée : le VO₂max et les zones de fréquence
 * cardiaque parlent du même système que la FC de repos et la variabilité. Les
 * séparer sur deux écrans obligeait à faire l'aller-retour pour les comparer.
 */
export default async function Cardio() {
  const today = new Date().toLocaleDateString("en-CA");
  const [snapshot, aerobic] = await Promise.all([
    loadSystem("cardio", today),
    loadAerobic(),
  ]);

  return (
    <SystemShell
      system={systemFor("cardio")!}
      snapshot={snapshot}
      after={
        <Card id="capacite">
          <CardHeader
            title="Capacité aérobie"
            aside="relatif et absolu, toujours ensemble"
          />
          <div className="space-y-6 p-5">
            {aerobic.decomposition ? (
              <Vo2maxSplit
                decomposition={aerobic.decomposition}
                fromInvalid={aerobic.decompositionFromInvalid}
                flags={aerobic.decompositionFlags}
              />
            ) : (
              <p className="text-sm text-[var(--text-mute)]">
                Aucun test aérobie valide.{" "}
                <Link href="/saisir?f=aerobic" className="text-[var(--primary)] underline">
                  En saisir un
                </Link>
                .
              </p>
            )}
            <HrZones
              zones={aerobic.zones}
              hrMax={aerobic.profile.hrMax}
              hrMaxIsDefault={aerobic.profile.hrMaxIsDefault}
              vt1Hr={aerobic.profile.vt1Hr}
              z2CeilingHr={aerobic.profile.z2CeilingHr}
            />
          </div>
        </Card>
      }
    />
  );
}
