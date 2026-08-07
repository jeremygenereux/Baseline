import { Card, CardHeader } from "@/components/ui/card";
import { AppleHealthImport } from "@/components/import/apple-health-import";
import { WithingsPanel } from "@/components/import/withings-panel";
import { loadImports } from "@/lib/data/imports";
import { loadStatus } from "@/lib/data/withings";

export const dynamic = "force-dynamic";

const FIELD_LABELS: Record<string, string> = {
  rhr: "FC de repos",
  hrv_sdnn: "VFC (SDNN)",
  hrv_rmssd: "VFC (RMSSD)",
  steps: "Pas",
  sleep_total_min: "Sommeil total",
  deep_sleep_min: "Sommeil profond",
  rem_sleep_min: "Sommeil paradoxal",
  spo2_pct: "Saturation",
  respiratory_rate: "Fréquence respiratoire",
  hydration_ml: "Hydratation",
  bp_systolic: "Systolique",
  bp_diastolic: "Diastolique",
  kcal: "Apport énergétique",
  protein_g: "Protéines",
  carbs_g: "Glucides",
  fat_g: "Lipides",
};

const nf = new Intl.NumberFormat("fr-CA");

export default async function Importer() {
  const [{ batches, coverage }, withings] = await Promise.all([loadImports(), loadStatus()]);

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 space-y-4 px-4 py-8 sm:px-6">
      <header className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="font-display text-2xl tracking-tight">Importer</h1>
        <p className="font-data text-xs text-[var(--text-mute)]">
          {batches.length} import{batches.length > 1 ? "s" : ""}
        </p>
      </header>

      <Card>
        <CardHeader title="Apple Santé" aside="export.zip" />
        <div className="space-y-5 p-5">
          <div className="text-sm leading-relaxed text-[var(--text-mute)]">
            <p>
              Sur ton iPhone : <span className="text-[var(--text)]">Santé</span> → ta photo
              en haut à droite → <span className="text-[var(--text)]">Exporter toutes les
              données de santé</span>. L&apos;iPhone produit un{" "}
              <span className="font-data">export.zip</span> — dépose-le tel quel, sans le
              décompresser.
            </p>
          </div>
          <AppleHealthImport />
        </div>
      </Card>

      <Card>
        <CardHeader
          title="Withings"
          aside={
            withings.connection
              ? `compte ${withings.connection.withingsUser}`
              : withings.configured
                ? "non connecté"
                : "à configurer"
          }
        />
        <WithingsPanel status={withings} />
      </Card>

      <Card>
        <CardHeader title="Ce que l'import remplit" />
        <div className="p-5">
          {coverage.length === 0 ? (
            <p className="text-sm text-[var(--text-mute)]">
              Aucune donnée importée pour l&apos;instant. Cette table se remplira après le
              premier import et dira, champ par champ, sur quelle période BaseLine a
              vraiment quelque chose à comparer.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-sm">
                <thead>
                  <tr className="text-left text-[var(--text-mute)]">
                    <th className="py-2 pr-4 font-normal">Mesure</th>
                    <th className="py-2 pr-4 text-right font-normal">Journées</th>
                    <th className="py-2 pr-4 text-right font-normal">Depuis</th>
                    <th className="py-2 text-right font-normal">Jusqu&apos;à</th>
                  </tr>
                </thead>
                <tbody>
                  {coverage.map((c) => (
                    <tr key={c.field} className="border-t border-[var(--border)]">
                      <td className="py-2 pr-4">{FIELD_LABELS[c.field] ?? c.field}</td>
                      <td className="font-data py-2 pr-4 text-right">{nf.format(c.days)}</td>
                      <td className="font-data py-2 pr-4 text-right text-[var(--text-mute)]">
                        {c.firstDay}
                      </td>
                      <td className="font-data py-2 text-right text-[var(--text-mute)]">
                        {c.lastDay}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="mt-4 text-xs leading-relaxed text-[var(--text-faint)]">
            Apple ne mesure la variabilité cardiaque qu&apos;en SDNN. Bevel et la plupart
            des bagues rapportent la RMSSD. Les deux vivent sur des échelles différentes :
            BaseLine les garde dans des colonnes distinctes et ne les moyenne jamais
            ensemble.
          </p>
        </div>
      </Card>

      {batches.length > 0 ? (
        <Card>
          <CardHeader title="Journal" aside={`${batches.length}`} />
          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] text-sm">
              <thead>
                <tr className="text-left text-[var(--text-mute)]">
                  <th className="px-5 py-3 font-normal">Importé le</th>
                  <th className="px-5 py-3 font-normal">Source</th>
                  <th className="px-5 py-3 text-right font-normal">Enregistrements</th>
                  <th className="px-5 py-3 text-right font-normal">Journées</th>
                  <th className="px-5 py-3 text-right font-normal">Période</th>
                </tr>
              </thead>
              <tbody>
                {batches.map((b) => (
                  <tr key={b.id} className="border-t border-[var(--border)]">
                    <td className="font-data px-5 py-3 text-xs">
                      {new Date(b.importedAt).toLocaleString("fr-CA", {
                        timeZone: "America/Toronto",
                        dateStyle: "short",
                        timeStyle: "short",
                      })}
                    </td>
                    <td className="px-5 py-3 text-xs text-[var(--text-mute)]">
                      {b.provider === "apple_health" ? "Apple Santé" : b.provider}
                      {b.exportDate ? (
                        <span className="font-data ml-2 text-[10px] text-[var(--text-faint)]">
                          export du {b.exportDate}
                        </span>
                      ) : null}
                    </td>
                    <td className="font-data px-5 py-3 text-right">
                      {nf.format(b.recordsSeen)}
                    </td>
                    <td className="font-data px-5 py-3 text-right">
                      {nf.format(b.daysWritten)}
                    </td>
                    <td className="font-data px-5 py-3 text-right text-xs text-[var(--text-mute)]">
                      {b.firstDay ? `${b.firstDay} → ${b.lastDay}` : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      ) : null}
    </main>
  );
}
