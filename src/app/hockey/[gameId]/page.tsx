import Link from "next/link";
import { notFound } from "next/navigation";

import { ShiftRows } from "@/components/hockey/shift-rows";
import { ShiftTimeline } from "@/components/hockey/shift-timeline";
import { Card, CardHeader } from "@/components/ui/card";
import { loadGame, mmss } from "@/lib/data/hockey";
import { fr } from "@/lib/rules/validity";

export const dynamic = "force-dynamic";

export default async function Match({
  params,
}: {
  params: Promise<{ gameId: string }>;
}) {
  const { gameId } = await params;
  const game = await loadGame(decodeURIComponent(gameId));
  if (!game) notFound();

  const s = game.summary;
  const counted = game.shifts.filter((x) => x.periodLabel !== "E");
  const warmups = game.shifts.length - counted.length;

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 space-y-4 px-4 py-8 sm:px-6">
      <header className="space-y-2">
        <Link
          href="/hockey"
          className="font-data text-xs text-[var(--text-mute)] transition-colors duration-[120ms] hover:text-[var(--text)]"
        >
          ← Saison
        </Link>
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h1 className="font-display text-2xl tracking-tight">
            {game.isHome ? game.teamAway : game.teamHome}
            <span className="ml-3 font-data text-lg text-[var(--text-mute)]">
              {game.isHome ? game.scoreHome : game.scoreAway}–
              {game.isHome ? game.scoreAway : game.scoreHome}
            </span>
          </h1>
          <p className="font-data text-xs text-[var(--text-mute)]">
            {game.playedOn} · semaine {game.weekNo ?? "?"} · {game.isHome ? "domicile" : "extérieur"}
          </p>
        </div>
        <p className="text-xs text-[var(--text-faint)]">
          {[game.venue, game.surface, game.city].filter(Boolean).join(" · ")}
        </p>
      </header>

      {s ? (
        <Card>
          <CardHeader title="Agrégats du match" aside="échauffement exclu" />
          <div className="grid grid-cols-2 gap-px bg-[var(--border)] sm:grid-cols-4">
            {[
              { label: "SHIFTS", value: String(s.shiftCount) },
              { label: "TEMPS DE GLACE", value: mmss(s.toiS) },
              {
                label: "TAUX DE GLACE",
                value: s.iceShare == null ? "—" : `${Math.round(s.iceShare * 100)} %`,
              },
              { label: "SHIFT MOYEN", value: mmss(s.avgShiftS) },
              { label: "PLUS LONG", value: mmss(s.longestShiftS) },
              { label: "REPOS MOYEN", value: mmss(s.restAvgS) },
              { label: "ZONE OFF.", value: mmss(s.ozS) },
              { label: "ZONE DÉF.", value: mmss(s.dzS) },
              { label: "POINTS", value: `${s.goals}B ${s.assists}A` },
              { label: "TIRS / BLOCS", value: `${s.sog} / ${s.blocks}` },
              {
                label: "DISTANCE",
                value: s.distanceTotalM == null ? "—" : `${Math.round(s.distanceTotalM)} m`,
              },
              {
                label: "VMAX MOY.",
                value: s.vmaxAvg == null ? "—" : `${fr(s.vmaxAvg, 1)} km/h`,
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
        <CardHeader title="Timeline des présences" aside="hauteur = Vmax" />
        <div className="p-5">
          <ShiftTimeline shifts={game.shifts} periods={game.periods} />
        </div>
      </Card>

      {game.periods.length > 0 ? (
        <Card>
          <CardHeader title="Périodes" />
          <div className="overflow-x-auto">
            <table className="w-full min-w-[480px] text-sm">
              <thead>
                <tr className="text-left text-[var(--text-mute)]">
                  <th className="px-5 py-3 font-normal">Période</th>
                  <th className="px-5 py-3 text-right font-normal">Durée</th>
                  <th className="px-5 py-3 text-right font-normal">Score</th>
                  <th className="px-5 py-3 text-right font-normal">Vidéo</th>
                </tr>
              </thead>
              <tbody>
                {game.periods.map((p) => (
                  <tr key={`${p.seq}-${p.label}`} className="border-t border-[var(--border)]">
                    <td className="px-5 py-3">{p.label}</td>
                    <td className="font-data px-5 py-3 text-right">{mmss(p.durationS)}</td>
                    <td className="font-data px-5 py-3 text-right text-[var(--text-mute)]">
                      {p.scoreHome == null || p.scoreAway == null
                        ? "—"
                        : `${p.scoreHome}–${p.scoreAway}`}
                    </td>
                    <td className="font-data px-5 py-3 text-right text-[var(--text-faint)]">
                      {p.ytStartS == null ? "—" : mmss(p.ytStartS)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      ) : null}

      <Card>
        <CardHeader
          title="Présences"
          aside={
            warmups > 0
              ? `${counted.length} comptés · ${warmups} d'échauffement`
              : `${counted.length}`
          }
        />
        <ShiftRows shifts={game.shifts} videoUrl={game.videoUrl} />
        <p className="px-5 pb-4 text-xs text-[var(--text-faint)]">
          Clique une ligne pour déplier les 36 champs du shift.
        </p>
      </Card>
    </main>
  );
}
