import { Card, CardHeader } from "@/components/ui/card";
import { SleepLab } from "@/components/health/sleep-lab";
import { SystemShell } from "@/components/health/system-shell";
import { loadHealth } from "@/lib/data/health";
import { loadSystem } from "@/lib/data/system";
import { systemFor } from "@/lib/systems";

export const dynamic = "force-dynamic";

/**
 * Les nuits.
 *
 * L'environnement et le mental y sont rangés : la lumière du jour et la
 * respiration lente agissent sur le rythme circadien, et nulle part ailleurs.
 */
export default async function Sommeil() {
  const today = new Date().toLocaleDateString("en-CA");
  const [snapshot, health] = await Promise.all([
    loadSystem("sommeil", today),
    loadHealth(today),
  ]);

  return (
    <SystemShell
      system={systemFor("sommeil")!}
      snapshot={snapshot}
      before={
        health.sleep.nights.length > 0 ? (
          <Card id="nuits">
            <CardHeader
              title="Nuits"
              aside={`${health.sleep.nights.length} enregistrées`}
            />
            <SleepLab sleep={health.sleep} />
          </Card>
        ) : null
      }
    />
  );
}
