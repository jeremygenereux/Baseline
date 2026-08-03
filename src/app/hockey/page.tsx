import Link from "next/link";

import { SeasonTrends } from "@/components/hockey/season-trends";
import { Card, CardHeader } from "@/components/ui/card";
import { loadSeason, mmss } from "@/lib/data/hockey";
import { fr } from "@/lib/rules/validity";

export const dynamic = "force-dynamic";

export default async function Hockey({
  searchParams,
}: {
  searchParams: Promise<{ saison?: string }>;
}) {
  const { saison } = await searchParams;
  const { totals, games, selected, options } = await loadSeason(saison);

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 space-y-4 px-4 py-8 sm:px-6">
      <header className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="font-display text-2xl tracking-tight">Hockey</h1>
        <p className="font-data text-xs text-[var(--text-mute)]">
          {selected
            ? `${selected.season}${selected.calibre ? ` · calibre ${selected.calibre}` : ""}`
            : "aucune saison"}
        </p>
      </header>

      {options.length > 1 ? (
        <nav className="flex flex-wrap gap-2" aria-label="Choix de la saison">
          {options.map((o) => {
            const active = o.key === selected?.key;
            return (
              <Link
                key={o.key}
                href={`/hockey?saison=${encodeURIComponent(o.key)}`}
                aria-current={active ? "page" : undefined}
                className={`rounded-lg border px-3 py-2 text-sm transition-colors duration-[120ms] ${
                  active
                    ? "border-[var(--primary-dim)] bg-[var(--primary-dim)]/15 text-[var(--primary)]"
                    : "border-[var(--border)] bg-[var(--surface-hi)] text-[var(--text-mute)] hover:border-[var(--border-hi)] hover:text-[var(--text)]"
                }`}
              >
                {o.season}
                {o.calibre ? ` · ${o.calibre}` : ""}
                <span className="font-data ml-2 text-xs text-[var(--text-faint)]">
                  {o.games}
                </span>
              </Link>
            );
          })}
        </nav>
      ) : null}

      {games.length === 0 ? (
        <Card className="p-6">
          <p className="text-sm text-[var(--text-mute)]">
            Aucun match en base. Le script de seed lit <code>Performances.numbers</code> ;
            l&apos;import CSV arrive dans cet écran.
          </p>
        </Card>
      ) : null}

      {totals ? (
        <Card>
          <CardHeader
            title="Performances sur la saison"
            aside="échauffements exclus"
          />
          <div className="grid grid-cols-2 gap-px bg-[var(--border)] sm:grid-cols-4">
            {[
              { label: "MATCHS", value: String(totals.games) },
              { label: "SHIFTS", value: String(totals.shiftCount) },
              { label: "TEMPS DE GLACE", value: mmss(totals.toiS) },
              { label: "TOI / MATCH", value: mmss(totals.toiAvgS) },
              { label: "POINTS", value: String(totals.points) },
              { label: "TIRS CADRÉS", value: String(totals.sog) },
              { label: "BLOCS", value: String(totals.blocks) },
              { label: "HITS", value: String(totals.hits) },
              { label: "+/-", value: String(totals.plusMinus) },
              {
                label: "PASSES RÉUSSIES",
                value: totals.passPct == null ? "—" : `${Math.round(totals.passPct * 100)} %`,
              },
              {
                label: "DISTANCE",
                value:
                  totals.distanceTotalM == null
                    ? "—"
                    : `${(totals.distanceTotalM / 1000).toFixed(2).replace(".", ",")} km`,
              },
              {
                label: "VMAX MOYENNE",
                value: totals.vmaxAvg == null ? "—" : `${fr(totals.vmaxAvg, 1)} km/h`,
              },
            ].map((m) => (
              <div key={m.label} className="bg-[var(--surface)] p-4">
                <p className="font-data text-[10px] tracking-[0.14em] text-[var(--text-mute)]">
                  {m.label}
                </p>
                <p className="font-data mt-1.5 text-lg">{m.value}</p>
              </div>
            ))}
          </div>
        </Card>
      ) : null}

      <Card>
        <CardHeader title="Évolution" aside="par match" />
        <div className="p-5">
          <SeasonTrends games={games} />
        </div>
      </Card>

      <Card>
        <CardHeader
          title="Matchs"
          aside={
            <Link href="/hockey/import" className="hover:text-[var(--primary)]">
              Importer un CSV →
            </Link>
          }
        />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-sm">
            <thead>
              <tr className="text-left text-[var(--text-mute)]">
                <th className="px-5 py-3 font-normal">Sem.</th>
                <th className="px-5 py-3 font-normal">Adversaire</th>
                <th className="px-5 py-3 font-normal">Score</th>
                <th className="px-5 py-3 text-right font-normal">Shifts</th>
                <th className="px-5 py-3 text-right font-normal">TOI</th>
                <th className="px-5 py-3 text-right font-normal">Glace</th>
                <th className="px-5 py-3 text-right font-normal">Distance</th>
                <th className="px-5 py-3 text-right font-normal">Vmax</th>
              </tr>
            </thead>
            <tbody>
              {games.map((g) => {
                const won =
                  g.scoreFor != null && g.scoreAgainst != null
                    ? g.scoreFor > g.scoreAgainst
                    : null;
                return (
                  <tr
                    key={g.id}
                    className="border-t border-[var(--border)] transition-colors duration-[120ms] hover:bg-[var(--surface-hi)]"
                  >
                    <td className="font-data px-5 py-3">
                      <Link href={`/hockey/${g.id}`} className="hover:text-[var(--primary)]">
                        S{g.weekNo ?? "?"}
                      </Link>
                    </td>
                    <td className="px-5 py-3">
                      <Link href={`/hockey/${g.id}`} className="hover:text-[var(--primary)]">
                        {g.opponent ?? "—"}
                        <span className="ml-2 text-xs text-[var(--text-faint)]">
                          {g.isHome ? "dom." : "ext."}
                        </span>
                      </Link>
                    </td>
                    <td
                      className={`font-data px-5 py-3 ${
                        won == null
                          ? ""
                          : won
                            ? "text-[var(--primary)]"
                            : "text-[var(--text-mute)]"
                      }`}
                    >
                      {g.scoreFor ?? "—"}–{g.scoreAgainst ?? "—"}
                    </td>
                    <td className="font-data px-5 py-3 text-right">{g.shiftCount}</td>
                    <td className="font-data px-5 py-3 text-right">{mmss(g.toiS)}</td>
                    <td className="font-data px-5 py-3 text-right text-[var(--text-mute)]">
                      {g.iceShare == null ? "—" : `${Math.round(g.iceShare * 100)} %`}
                    </td>
                    <td className="font-data px-5 py-3 text-right text-[var(--text-mute)]">
                      {g.distanceTotalM == null ? "—" : `${Math.round(g.distanceTotalM)} m`}
                    </td>
                    <td className="font-data px-5 py-3 text-right text-[var(--text-mute)]">
                      {g.vmaxAvg == null ? "—" : fr(g.vmaxAvg, 1)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      <p className="text-xs text-[var(--text-faint)]">
        Le taux de présence sur glace se lit avec prudence quand un match n&apos;a pas ses
        trois périodes enregistrées : le dénominateur est plus court.
      </p>
    </main>
  );
}
