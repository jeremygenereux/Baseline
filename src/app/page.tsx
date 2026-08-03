import { AlertList } from "@/components/today/alert-list";
import { HriHero } from "@/components/today/hri-hero";
import { MetricStrip } from "@/components/today/metric-strip";
import { loadToday } from "@/lib/data/today";
import { computeHri } from "@/lib/rules/hri";
import { evaluateAlerts } from "@/lib/rules/alerts";

export const dynamic = "force-dynamic";

const LONG_DATE = new Intl.DateTimeFormat("fr-CA", {
  weekday: "short",
  day: "numeric",
  month: "long",
});

export default async function Today() {
  const now = new Date();
  const today = now.toLocaleDateString("en-CA"); // AAAA-MM-JJ en heure locale

  const snapshot = await loadToday(today);
  const hri = computeHri(snapshot.hriInputs);
  const alerts = evaluateAlerts(snapshot.alertContext);

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 space-y-4 px-4 py-8 sm:px-6">
      <header className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="font-display text-2xl tracking-tight">Aujourd&apos;hui</h1>
        <p className="font-data text-xs text-[var(--text-mute)]">
          {LONG_DATE.format(now)}
          {snapshot.daysToSeason != null && snapshot.daysToSeason > 0
            ? ` · J-${snapshot.daysToSeason} saison`
            : ""}
        </p>
      </header>

      <div className="grid gap-4 lg:grid-cols-2">
        <HriHero hri={hri} />
        <AlertList alerts={alerts} />
      </div>

      <MetricStrip metrics={snapshot.sparklines} />

      <p className="text-xs text-[var(--text-faint)]">
        Le panneau iCal du §6.1 arrive en v0.3 : il demande EventKit ou un export .ics.
      </p>
    </main>
  );
}
