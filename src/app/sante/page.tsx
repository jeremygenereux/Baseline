import Link from "next/link";
import { Suspense } from "react";

import { SystemRingCard } from "@/components/health/system-ring";
import { MetricGrid } from "@/components/health/metric-grid";
import { Card, CardHeader } from "@/components/ui/card";
import { loadAtlas } from "@/lib/data/atlas";
import { loadDashboard } from "@/lib/data/dashboard";

export const dynamic = "force-dynamic";

/**
 * L'atlas — la porte d'entrée des tendances.
 *
 * Un anneau par système, la question qu'il pose, et son pire indicateur.
 * On creuse en cliquant ; rien d'autre ne s'impose. « Ce qui a bougé »
 * vit ici plutôt qu'à l'accueil : c'est de la lecture de tendance, pas
 * un rendez-vous.
 */
export default async function Sante() {
  const today = new Date().toLocaleDateString("en-CA");
  const [rings, dashboard] = await Promise.all([loadAtlas(today), loadDashboard(today)]);

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 space-y-4 px-4 py-8 sm:px-6">
      <header>
        <h1 className="font-display text-2xl tracking-tight">Santé</h1>
        <p className="mt-1 text-sm text-[var(--text-mute)]">
          Des tendances, jamais du temps réel — la montre le fait déjà.
        </p>
      </header>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {rings.map((ring) => (
          <SystemRingCard key={ring.key} ring={ring} />
        ))}
      </div>
      <p className="text-xs leading-relaxed text-[var(--text-faint)]">
        La part des indicateurs de chaque système dans leur bonne bande, sur des échelles
        nommées dont les seuils s&apos;affichent au clic. La couleur vient du pire
        indicateur — un système n&apos;est pas « bon en moyenne » quand une jauge est à
        corriger.
      </p>

      {dashboard.moved.length > 0 ? (
        <Card>
          <CardHeader
            title="Ce qui a bougé"
            aside={`${dashboard.moved.length} sur ${dashboard.metrics.length}`}
          />
          <div className="p-5">
            <Suspense fallback={null}>
              <MetricGrid metrics={dashboard.moved} today={today} />
            </Suspense>
            <p className="mt-4 text-xs leading-relaxed text-[var(--text-faint)]">
              Moyenne 7 jours contre moyenne 28 jours ; sous 2 %, l&apos;écart relève du
              bruit et n&apos;apparaît pas ici. Clique une carte pour sa courbe et sa
              provenance.
            </p>
          </div>
        </Card>
      ) : null}

      <Card className="px-5 py-4">
        <p className="text-xs leading-relaxed text-[var(--text-faint)]">
          Le dossier — biologie, vaccins, documents — vit dans{" "}
          <Link href="/dossier" className="text-[var(--text-mute)] underline">
            Dossier
          </Link>
          , et la méthode des corrélations dans{" "}
          <Link href="/liens" className="text-[var(--text-mute)] underline">
            Méthode
          </Link>
          .
        </p>
      </Card>
    </main>
  );
}
