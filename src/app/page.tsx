import Link from "next/link";

import { AlertList } from "@/components/today/alert-list";
import { SystemRingCard } from "@/components/health/system-ring";
import { Card, CardHeader } from "@/components/ui/card";
import { loadAtlas } from "@/lib/data/atlas";
import { loadRendezVous, type RendezVous } from "@/lib/data/rendezvous";
import { loadToday } from "@/lib/data/today";
import { loadLinks } from "@/lib/data/links";
import { evaluateAlerts } from "@/lib/rules/alerts";

export const dynamic = "force-dynamic";

const LONG_DATE = new Intl.DateTimeFormat("fr-CA", {
  weekday: "short",
  day: "numeric",
  month: "long",
});

/**
 * L'accueil : le rendez-vous d'abord.
 *
 * BaseLine est un OS de longévité, pas un tracker — la première question de
 * l'écran n'est donc pas « combien aujourd'hui ? » mais « **quand est ton
 * prochain bilan, et est-il dû ?** ». L'état des systèmes vient ensuite, en
 * anneaux qu'on creuse, à la Bevel. Les murs de cartes ont déménagé : les
 * mesures brutes vivent dans les pages système, repliées.
 */
export default async function Accueil() {
  const now = new Date();
  const today = now.toLocaleDateString("en-CA");

  const [rv, rings, snapshot, links] = await Promise.all([
    loadRendezVous(today),
    loadAtlas(today),
    loadToday(today),
    loadLinks(today),
  ]);

  const alerts = evaluateAlerts(snapshot.alertContext);
  const appris = links.findings.filter(
    (f) => f.verdict === "retenu" || f.verdict === "contraire",
  );

  // Le plus dû passe devant — mensuel avant hebdo à urgence égale, parce
  // qu'il emporte les tests.
  const principal = rv.mensuel.due ? rv.mensuel : rv.hebdo;
  const secondaire = principal.period === "mensuel" ? rv.hebdo : rv.mensuel;

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 space-y-4 px-4 py-8 sm:px-6">
      <header className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="font-display text-2xl tracking-tight">BaseLine</h1>
        <p className="font-data text-xs text-[var(--text-mute)]">{LONG_DATE.format(now)}</p>
      </header>

      {/* Le rendez-vous — la raison d'ouvrir l'app. */}
      <div className="grid gap-4 lg:grid-cols-[3fr_2fr]">
        <Card
          signal={principal.due ? "amber" : "none"}
          className="flex flex-col justify-between p-6"
        >
          <div>
            <p className="font-data text-[11px] tracking-[0.22em] text-[var(--text-faint)] uppercase">
              Ton prochain rendez-vous
            </p>
            <h2 className="font-display mt-3 text-3xl tracking-tight">
              Bilan {principal.period === "hebdo" ? "hebdomadaire" : "mensuel"}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[var(--text-mute)]">
              <Echeance rv={principal} />
              {principal.period === "mensuel" && rv.dueTests > 0
                ? ` ${rv.dueTests} test${rv.dueTests > 1 ? "s" : ""} guidé${rv.dueTests > 1 ? "s" : ""} t'y attendent.`
                : ""}
            </p>
          </div>
          <div className="mt-5 flex flex-wrap items-center gap-4">
            <Link
              href={`/bilan/${principal.period}`}
              className={`rounded-lg border border-[var(--primary-dim)] bg-[var(--primary-dim)]/15 px-6 py-2.5 text-sm font-medium text-[var(--primary)] transition-colors duration-[160ms] hover:bg-[var(--primary-dim)]/30 ${principal.due ? "bilan-pulse" : ""}`}
            >
              {principal.due ? "Commencer le bilan" : "Rejouer le bilan"}
            </Link>
            <Link
              href={`/bilan/${secondaire.period}`}
              className="font-data text-xs text-[var(--text-faint)] transition-colors duration-[120ms] hover:text-[var(--text)]"
            >
              {secondaire.period === "hebdo" ? "hebdo" : "mensuel"} :{" "}
              <Echeance rv={secondaire} court />
            </Link>
          </div>
        </Card>

        <AlertList alerts={alerts} />
      </div>

      {/* L'état des systèmes — des comptes d'indicateurs, pas des scores. */}
      <section>
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="text-sm text-[var(--text-mute)]">L&apos;état de tes systèmes</h2>
          <Link
            href="/sante"
            className="font-data text-xs text-[var(--text-faint)] transition-colors duration-[120ms] hover:text-[var(--text)]"
          >
            Tout l&apos;atlas →
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {rings.map((ring) => (
            <SystemRingCard key={ring.key} ring={ring} />
          ))}
        </div>
        <p className="mt-2 text-xs leading-relaxed text-[var(--text-faint)]">
          Chaque anneau compte les indicateurs du système dans leur bonne bande — des
          échelles nommées, pas un score inventé. La couleur vient du pire d&apos;entre eux.
        </p>
      </section>

      {appris.length > 0 ? (
        <Card>
          <CardHeader title="Ce qu'on a appris" aside={`${appris.length} liens retenus`} />
          <div className="space-y-3 p-5">
            {appris.slice(0, 5).map((f) => (
              <div key={f.hypothesis.id} className="flex gap-3">
                <span
                  aria-hidden
                  className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full"
                  style={{
                    background: f.verdict === "contraire" ? "var(--amber)" : "var(--primary)",
                  }}
                />
                <p className="text-xs leading-relaxed text-[var(--text-mute)]">{f.sentence}</p>
              </div>
            ))}
            <p className="text-xs leading-relaxed text-[var(--text-faint)]">
              Une corrélation n&apos;est pas une cause.{" "}
              <Link href="/liens" className="underline">
                Voir la méthode et les hypothèses écartées
              </Link>
              .
            </p>
          </div>
        </Card>
      ) : null}
    </main>
  );
}

function Echeance({ rv, court = false }: { rv: RendezVous; court?: boolean }) {
  if (rv.daysAgo == null) {
    return <>{court ? "jamais fait" : "Jamais fait — la première référence se pose maintenant."}</>;
  }
  if (rv.due) {
    const depuis = rv.daysAgo === 0 ? "aujourd'hui" : `depuis ${rv.daysAgo} j`;
    return <>{court ? `dû ${depuis}` : `Dû ${depuis} — le dernier date du ${rv.lastDone}.`}</>;
  }
  return (
    <>
      {court
        ? `dans ${rv.dueInDays} j`
        : `À jour — le prochain est dans ${rv.dueInDays} j (dernier le ${rv.lastDone}).`}
    </>
  );
}
