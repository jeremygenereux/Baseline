import type { ReactNode } from "react";
import Link from "next/link";

import { Card, CardHeader } from "@/components/ui/card";
import { FindingRow } from "@/components/health/finding-row";
import { IndicatorRow } from "@/components/health/indicator-row";
import { MetricGrid } from "@/components/health/metric-grid";
import { mostConcerning } from "@/lib/rules/indicators";
import type { SystemSnapshot } from "@/lib/data/system";
import type { System } from "@/lib/systems";

/**
 * La coquille commune aux écrans de système.
 *
 * Quatre écrans qui se ressemblent doivent se ressembler *par construction* :
 * en les écrivant séparément, ils divergeraient au premier ajout. Chaque page
 * n'écrit plus que ce qui lui est propre.
 */
export function SystemShell({
  system,
  snapshot,
  before,
  after,
}: {
  system: System;
  snapshot: SystemSnapshot;
  /** Panneaux propres au système, placés avant les mesures. */
  before?: ReactNode;
  after?: ReactNode;
}) {
  const { today, metrics, moved, findings, tested, indicators } = snapshot;
  const alerte = mostConcerning(indicators);
  const retenus = findings.filter(
    (f) => f.verdict === "retenu" || f.verdict === "contraire",
  );

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 space-y-4 px-4 py-8 sm:px-6">
      <header className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h1 className="font-display text-2xl tracking-tight">{system.label}</h1>
          <p className="mt-1 text-sm text-[var(--text-mute)]">{system.question}</p>
        </div>
        <p className="font-data text-xs text-[var(--text-mute)]">
          {metrics.length} mesure{metrics.length > 1 ? "s" : ""}
          {tested > 0 ? ` · ${tested} hypothèses testées` : ""}
        </p>
      </header>

      {/* Les indicateurs d'abord : ce sont eux qui répondent à la question du
          système. Les mesures brutes viennent après, pour qui veut creuser. */}
      {indicators.length > 0 ? (
        <Card
          id="indicateurs"
          signal={
            alerte?.band === "à corriger"
              ? "red"
              : alerte?.band === "à surveiller"
                ? "amber"
                : "none"
          }
        >
          <CardHeader
            title="Indicateurs"
            aside={
              alerte?.band === "à corriger" || alerte?.band === "à surveiller"
                ? `${alerte.label} ${alerte.band}`
                : `${indicators.filter((i) => i.band != null).length} calculés`
            }
          />
          <div className="grid grid-cols-1 gap-3 p-5 lg:grid-cols-2">
            {indicators.map((i) => (
              <IndicatorRow key={i.key} indicator={i} />
            ))}
          </div>
          <p className="px-5 pb-4 text-xs leading-relaxed text-[var(--text-faint)]">
            Ces échelles situent parmi des repères de population — elles ne
            diagnostiquent rien. Chaque jauge dit d&apos;où viennent ses seuils, et un
            indicateur qui manque de données le dit au lieu d&apos;afficher une valeur
            par défaut.
          </p>
        </Card>
      ) : null}

      {before}

      {moved.length > 0 ? (
        <Card id="apercu">
          <CardHeader
            title="Ce qui a bougé"
            aside={`${moved.length} sur ${metrics.length}`}
          />
          <div className="p-5">
            <MetricGrid metrics={moved} today={today} />
          </div>
        </Card>
      ) : null}

      {metrics.length > 0 ? (
        <Card id={moved.length > 0 ? "toutes" : "apercu"}>
          <CardHeader title="Toutes les mesures" aside={`${metrics.length}`} />
          <details className="p-5">
            <summary className="cursor-pointer text-sm text-[var(--text-mute)]">
              Voir les {metrics.length} mesures brutes
            </summary>
            <div className="mt-4">
            <MetricGrid metrics={metrics} today={today} />
              <p className="mt-4 text-xs leading-relaxed text-[var(--text-faint)]">
                Clique une carte pour sa courbe, ses bornes et sa provenance. La flèche
                compare la moyenne 7 jours à la moyenne 28 jours et reste muette sous 2 %,
                en deçà desquels l&apos;écart relève du bruit.
              </p>
            </div>
          </details>
        </Card>
      ) : (
        <Card className="p-8 text-center">
          <p className="text-sm text-[var(--text-mute)]">
            Aucune mesure sur cette fenêtre.
          </p>
          <Link
            href="/importer"
            className="mt-4 inline-block rounded-lg border border-[var(--primary)] px-4 py-2 text-sm text-[var(--primary)] transition-colors duration-[120ms] hover:bg-[var(--primary)] hover:text-black"
          >
            Importer →
          </Link>
        </Card>
      )}

      {after}

      {findings.length > 0 ? (
        <Card id="liens">
          <CardHeader
            title="Ce qui bouge avec"
            aside={retenus.length > 0 ? `${retenus.length} retenus` : "rien de concluant"}
          />
          <div className="space-y-3 p-5">
            {findings.map((f) => (
              <FindingRow key={f.hypothesis.id} finding={f} />
            ))}
            <p className="text-xs leading-relaxed text-[var(--text-faint)]">
              Une corrélation n&apos;est pas une cause. Seules des hypothèses déclarées
              d&apos;avance sont testées, et le lot entier subit une correction pour tests
              multiples.{" "}
              <Link href="/liens" className="underline">
                La méthode en détail
              </Link>
              .
            </p>
          </div>
        </Card>
      ) : null}
    </main>
  );
}
