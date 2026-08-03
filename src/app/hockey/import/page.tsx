import Link from "next/link";

import { CsvImport } from "@/components/hockey/csv-import";
import { Card, CardHeader } from "@/components/ui/card";
import { loadSeason, loadSeasonOptions } from "@/lib/data/hockey";

export const dynamic = "force-dynamic";

export default async function ImportHockey() {
  const [{ games }, options] = await Promise.all([loadSeason(), loadSeasonOptions()]);

  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-8 sm:px-6">
      <header className="mb-6">
        <Link
          href="/hockey"
          className="font-data text-xs text-[var(--text-mute)] transition-colors duration-[120ms] hover:text-[var(--text)]"
        >
          ← Hockey
        </Link>
        <h1 className="font-display mt-2 text-2xl tracking-tight">Import CSV</h1>
        <p className="mt-1 text-sm text-[var(--text-mute)]">
          Le tableau « Revue des présences individuelles sur glace », 36 colonnes. Rien
          n&apos;est écrit avant que tu aies vu la prévisualisation.
        </p>
      </header>

      <Card>
        <CardHeader title="Présences" aside="CSV" />
        <div className="p-5">
          <CsvImport
            games={games.map((g) => ({
              id: g.id,
              label: `S${g.weekNo ?? "?"} · ${g.opponent ?? g.id}`,
            }))}
            seasons={[...new Set(options.map((o) => o.season))]}
          />
        </div>
      </Card>
    </main>
  );
}
