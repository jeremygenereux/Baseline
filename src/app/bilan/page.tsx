import Link from "next/link";

import { Card } from "@/components/ui/card";
import { loadBilan } from "@/lib/data/bilan";
import { loadSeries } from "@/lib/data/metrics";
import { daysBetween } from "@/lib/series";
import { monthlyProtocols, totalMinutes } from "@/lib/protocols";

export const dynamic = "force-dynamic";

/**
 * Le rendez-vous — la raison d'être de l'app.
 *
 * BaseLine n'est pas un tracker temps réel : Bevel et la montre le font déjà.
 * C'est un hub qu'on ouvre une fois par semaine. Cette page est la porte
 * d'entrée de ce rituel : l'hebdomadaire relit la semaine et prend le WHO-5,
 * le mensuel y ajoute les quatre tests guidés.
 */
export default async function BilanHub() {
  const today = new Date().toLocaleDateString("en-CA");
  const [tests, series] = await Promise.all([
    loadBilan(today),
    loadSeries(["who5_score"], "2020-01-01", today),
  ]);

  const who5 = series.get("who5_score") ?? [];
  const lastWho5 = who5[who5.length - 1] ?? null;
  const who5Age = lastWho5 ? daysBetween(lastWho5.day, today) : null;
  const testMinutes = totalMinutes(monthlyProtocols());

  return (
    <main className="mx-auto w-full max-w-xl flex-1 px-4 py-8 sm:px-6">
      <header className="mb-6">
        <h1 className="font-display text-2xl tracking-tight">Bilan</h1>
        <p className="mt-1 text-sm leading-relaxed text-[var(--text-mute)]">
          Le rendez-vous avec tes données — pas un flux à surveiller, un moment où
          l&apos;on répond à une seule question : est-ce que ça s&apos;améliore ?
        </p>
      </header>

      <div className="space-y-3">
        <Link href="/bilan/hebdo" className="card card--interactive block p-5">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="font-display text-lg">Hebdomadaire</h2>
            <span className="font-data text-xs text-[var(--text-faint)]">≈ 5 min</span>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-[var(--text-mute)]">
            La semaine contre la précédente, module par module, et le WHO-5 de la
            période. Termine sur la synthèse et les prochaines étapes.
          </p>
          <p className="font-data mt-3 text-[11px] text-[var(--text-faint)]">
            {who5Age == null
              ? "WHO-5 jamais passé"
              : who5Age === 0
                ? "WHO-5 fait aujourd'hui"
                : `dernier WHO-5 il y a ${who5Age} j`}
          </p>
        </Link>

        <Link href="/bilan/mensuel" className="card card--interactive block p-5">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="font-display text-lg">Mensuel</h2>
            <span className="font-data text-xs text-[var(--text-faint)]">
              ≈ {testMinutes + 10} min
            </span>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-[var(--text-mute)]">
            Les quatre tests guidés — tension, circonférences, isométrique, saut —
            puis la revue du mois entier et sa synthèse.
          </p>
          <p className="font-data mt-3 text-[11px] text-[var(--text-faint)]">
            {tests.dueCount === 0
              ? "tests à jour"
              : `${tests.dueCount} test${tests.dueCount > 1 ? "s" : ""} dû${tests.dueCount > 1 ? "s" : ""}`}
          </p>
        </Link>
      </div>

      <Card className="mt-5 px-5 py-4">
        <p className="text-xs leading-relaxed text-[var(--text-faint)]">
          Entre deux bilans, l&apos;app reste consultable — les systèmes, les tendances et
          les corrélations vivent dans la barre du haut. Le bilan ne remplace pas la
          navigation : il la résume.
        </p>
      </Card>
    </main>
  );
}
