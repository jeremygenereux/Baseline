import Link from "next/link";

import { BodyMap } from "@/components/body/body-map";
import { TrendChart } from "@/components/body/trend-chart";
import { Card, CardHeader } from "@/components/ui/card";
import { loadBody } from "@/lib/data/body";
import { fr } from "@/lib/rules/validity";

export const dynamic = "force-dynamic";

const SITE_LABELS: Record<string, string> = {
  cou: "Cou",
  epaules: "Épaules",
  poitrine: "Poitrine",
  taille: "Taille",
  hanches: "Hanches",
  bras_g: "Bras G",
  bras_d: "Bras D",
  avant_bras_g: "Avant-bras G",
  avant_bras_d: "Avant-bras D",
  cuisse_g: "Cuisse G",
  cuisse_d: "Cuisse D",
  mollet_g: "Mollet G",
  mollet_d: "Mollet D",
};

function pct(value: number | null): string {
  if (value == null) return "—";
  return `${value >= 0 ? "+" : ""}${fr(value, 1)} %`;
}

export default async function Corps() {
  const today = new Date().toLocaleDateString("en-CA");
  const body = await loadBody(today);

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 space-y-4 px-4 py-8 sm:px-6">
      <header className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="font-display text-2xl tracking-tight">Corps</h1>
        <p className="font-data text-xs text-[var(--text-mute)]">
          {body.latestDay ? `dernier scan ${body.latestDay}` : "aucun scan"}
          {body.scanCount > 0 ? ` · ${body.scanCount} au total` : ""}
        </p>
      </header>

      {body.scanCount === 0 ? (
        <Card className="p-6">
          <p className="text-sm text-[var(--text-mute)]">
            Aucun scan corporel enregistré.{" "}
            <Link href="/saisir?f=body-scan" className="text-[var(--primary)] underline">
              En saisir un
            </Link>
            .
          </p>
        </Card>
      ) : null}

      {/* Moyennes 7 j — jamais la valeur brute par défaut (§3.2). */}
      <Card>
        <CardHeader title="Composition" aside="moyennes 7 jours" />
        <div className="grid grid-cols-2 gap-px bg-[var(--border)] sm:grid-cols-3">
          {[
            { label: "Poids", value: body.weight7d, unit: "kg" },
            { label: "Masse maigre", value: body.leanMass7d, unit: "kg" },
            { label: "Masse grasse", value: body.fatMass7d, unit: "kg" },
          ].map((m) => (
            <div key={m.label} className="bg-[var(--surface)] p-5">
              <p className="font-data text-[11px] tracking-[0.16em] text-[var(--text-mute)]">
                {m.label.toUpperCase()}
              </p>
              <p className="font-data mt-2 text-2xl">
                {m.value == null ? "—" : fr(m.value, 1)}
                <span className="ml-1 text-xs text-[var(--text-faint)]">{m.unit}</span>
              </p>
            </div>
          ))}
        </div>
        <details className="border-t border-[var(--border)] px-5 py-3">
          <summary className="cursor-pointer text-xs text-[var(--text-mute)]">
            Voir la valeur brute du dernier scan
          </summary>
          <p className="font-data mt-2 text-xs text-[var(--text-faint)]">
            {body.weightRaw == null ? "—" : `${fr(body.weightRaw, 2)} kg`}
            {body.fatPctRaw == null ? "" : ` · ${fr(body.fatPctRaw, 1)} % de gras`}
            {" — valeur d'un seul jour, dominée par l'hydratation et le glycogène."}
          </p>
        </details>
      </Card>

      <Card>
        <CardHeader title="Carte segmentaire" aside="survol pour le détail" />
        <div className="p-5">
          <BodyMap segments={body.segments} />
        </div>

        <div className="overflow-x-auto border-t border-[var(--border)]">
          <table className="w-full min-w-[420px] text-sm">
            <thead>
              <tr className="text-left text-[var(--text-mute)]">
                <th className="px-5 py-3 font-normal">Segment</th>
                <th className="px-5 py-3 text-right font-normal">Muscle</th>
                <th className="px-5 py-3 text-right font-normal">Gras</th>
                <th className="px-5 py-3 text-right font-normal">Δ 30 j</th>
                <th className="px-5 py-3 text-right font-normal">Δ 90 j</th>
              </tr>
            </thead>
            <tbody>
              {body.segments.map((s) => (
                <tr key={s.key} className="border-t border-[var(--border)]">
                  <td className="px-5 py-3">{s.label}</td>
                  <td className="font-data px-5 py-3 text-right">
                    {s.muscleKg == null ? "—" : `${fr(s.muscleKg, 2)}`}
                  </td>
                  <td className="font-data px-5 py-3 text-right text-[var(--text-mute)]">
                    {s.fatKg == null ? "—" : `${fr(s.fatKg, 2)}`}
                  </td>
                  <td className="font-data px-5 py-3 text-right text-[var(--text-mute)]">
                    {pct(s.delta30Pct)}
                  </td>
                  <td className="font-data px-5 py-3 text-right text-[var(--text-mute)]">
                    {pct(s.delta90Pct)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card>
        <CardHeader title="Tendances" aside="poids · maigre · gras" />
        <div className="p-5">
          <TrendChart trend={body.trend} />
        </div>
      </Card>

      <Card>
        <CardHeader
          title="Circonférences"
          aside={
            body.circumferences.length
              ? `${body.circumferences.length} sites`
              : undefined
          }
        />
        <div className="p-5">
          {body.circumferences.length === 0 ? (
            <p className="text-sm text-[var(--text-mute)]">
              Aucune circonférence enregistrée.{" "}
              <Link
                href="/saisir?f=circumference"
                className="text-[var(--primary)] underline"
              >
                En saisir
              </Link>{" "}
              — ZOZO Fit ou ruban.
            </p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-[var(--text-mute)]">
                  <th className="pb-3 font-normal">Site</th>
                  <th className="pb-3 text-right font-normal">Actuel</th>
                  <th className="pb-3 text-right font-normal">Δ vs précédent</th>
                </tr>
              </thead>
              <tbody>
                {body.circumferences.map((c) => {
                  const delta =
                    c.previousCm == null ? null : c.latestCm - c.previousCm;
                  return (
                    <tr key={c.site} className="border-t border-[var(--border)]">
                      <td className="py-3">{SITE_LABELS[c.site] ?? c.site}</td>
                      <td className="font-data py-3 text-right">{fr(c.latestCm, 1)} cm</td>
                      <td className="font-data py-3 text-right text-[var(--text-mute)]">
                        {delta == null
                          ? "—"
                          : `${delta >= 0 ? "+" : ""}${fr(delta, 1)} cm`}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </Card>

      <p className="text-xs text-[var(--text-faint)]">
        La galerie de photos standardisées et le comparateur avant/après du §6.2 demandent
        du stockage de fichiers : reportés en v0.2, avec le comparateur de maillages ZOZO.
      </p>
    </main>
  );
}
