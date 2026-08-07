import { Card, CardHeader } from "@/components/ui/card";
import { BiologySection } from "@/components/biology/biology-section";
import { loadBiology, type PanelKind } from "@/lib/data/biology";
import { loadDossier } from "@/lib/data/dossier";
import { countDue, type ImmunizationStatus } from "@/lib/rules/immunization";

export const dynamic = "force-dynamic";

const STATUS_STYLE: Record<ImmunizationStatus, string> = {
  "non couvert": "text-[var(--red)]",
  "en retard": "text-[var(--red)]",
  "bientôt dû": "text-[var(--amber)]",
  "à jour": "text-[var(--primary)]",
  "sans rappel": "text-[var(--text-faint)]",
};

const ROUTE_LABELS: Record<string, string> = {
  im: "intramusculaire",
  sc: "sous-cutané",
  oral: "oral",
};

const STATUS_RX: Record<string, string> = {
  dispensed: "servie",
  not_dispensed: "non servie",
  active: "en cours",
  stopped: "arrêtée",
};

export default async function Dossier({
  searchParams,
}: {
  searchParams: Promise<{ type?: string; panel?: string }>;
}) {
  const today = new Date().toLocaleDateString("en-CA");
  const params = await searchParams;
  const kind: PanelKind = params.type === "cpet" ? "cpet" : "blood";

  const [{ doses, states, prescriptions, episodes, active }, biology] = await Promise.all([
    loadDossier(today),
    loadBiology(today, kind, params.panel),
  ]);

  const due = countDue(states);
  const vaccineDoses = doses.filter((d) => d.kind === "vaccine").length;

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 space-y-4 px-4 py-8 sm:px-6">
      <header className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="font-display text-2xl tracking-tight">Dossier médical</h1>
        <p className="font-data text-xs text-[var(--text-mute)]">
          {vaccineDoses} doses · {states.length} antigènes · {prescriptions.length}{" "}
          ordonnances
        </p>
      </header>

      <BiologySection snapshot={biology} kind={kind} />

      {/* Ce qu'un urgentiste doit voir en premier. */}
      <Card id="vaccins" signal={active.length > 0 ? "amber" : "none"}>
        <CardHeader title="Traitement en cours" />
        <div className="p-5">
          {active.length === 0 ? (
            <>
              <p className="text-sm text-[var(--primary)]">Aucun médicament en cours.</p>
              <p className="mt-2 text-xs leading-relaxed text-[var(--text-mute)]">
                Toutes les ordonnances au dossier sont des cures ponctuelles terminées.
                Présenter un opioïde prescrit en 2022 comme un traitement actuel serait
                faux, et dangereux si quelqu&apos;un lisait ce dossier en urgence.
              </p>
            </>
          ) : (
            <ul className="space-y-2">
              {active.map((p) => (
                <li key={p.drug} className="text-sm">
                  {p.drug}
                  {p.category ? (
                    <span className="ml-2 text-xs text-[var(--text-faint)]">
                      {p.category}
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </div>
      </Card>

      <Card tone={due > 0 ? "amber" : "default"}>
        <CardHeader
          title="Couverture vaccinale"
          aside={due > 0 ? `${due} à prévoir` : "à jour"}
        />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[620px] text-sm">
            <thead>
              <tr className="text-left text-[var(--text-mute)]">
                <th className="px-5 py-3 font-normal">Antigène</th>
                <th className="px-5 py-3 text-right font-normal">Doses</th>
                <th className="px-5 py-3 text-right font-normal">Dernière</th>
                <th className="px-5 py-3 text-right font-normal">Prochaine</th>
                <th className="px-5 py-3 text-right font-normal">État</th>
              </tr>
            </thead>
            <tbody>
              {states.map((s) => (
                <tr key={s.antigen} className="border-t border-[var(--border)]">
                  <td className="px-5 py-3">
                    {s.label}
                    {s.natural ? (
                      <span className="ml-2 text-[10px] text-[var(--text-mute)]">
                        immunité naturelle
                      </span>
                    ) : null}
                  </td>
                  <td className="font-data px-5 py-3 text-right">
                    {s.doses === 0 ? "—" : s.doses}
                  </td>
                  <td className="font-data px-5 py-3 text-right text-[var(--text-mute)]">
                    {s.lastOn ?? "—"}
                  </td>
                  <td className="font-data px-5 py-3 text-right text-[var(--text-mute)]">
                    {s.nextDueOn ?? "—"}
                  </td>
                  <td className={`font-data px-5 py-3 text-right text-xs ${STATUS_STYLE[s.status]}`}>
                    {s.status}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="px-5 pb-4 text-xs leading-relaxed text-[var(--text-faint)]">
          Les intervalles sont ceux du calendrier québécois pour un adulte en bonne santé.
          « Sans rappel » veut dire qu&apos;aucun rappel de routine n&apos;est prévu pour
          cet antigène — pas que la couverture est acquise pour la vie. BaseLine
          n&apos;est pas un dispositif médical, et la décision reste médicale.
        </p>
      </Card>

      <Card>
        <CardHeader title="Carnet de vaccination" aside={`${doses.length} entrées`} />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="text-left text-[var(--text-mute)]">
                <th className="px-5 py-3 font-normal">Date</th>
                <th className="px-5 py-3 font-normal">Antigène</th>
                <th className="px-5 py-3 font-normal">Produit</th>
                <th className="px-5 py-3 text-right font-normal">Dose</th>
                <th className="px-5 py-3 font-normal">Lot</th>
                <th className="px-5 py-3 font-normal">Lieu</th>
              </tr>
            </thead>
            <tbody>
              {doses.map((d) => (
                <tr key={d.id} className="border-t border-[var(--border)]">
                  <td className="font-data px-5 py-3 text-xs">
                    {d.administeredOn ?? "—"}
                    {d.uncertain ? (
                      <span
                        className="ml-1 text-[var(--amber)]"
                        title="Lecture incertaine du carnet papier manuscrit"
                      >
                        ?
                      </span>
                    ) : null}
                  </td>
                  <td className="px-5 py-3">{d.antigenLabel}</td>
                  <td className="px-5 py-3 text-[var(--text-mute)]">
                    {d.kind === "natural" ? (
                      <span className="text-xs">infection naturelle</span>
                    ) : (
                      d.product ?? "—"
                    )}
                  </td>
                  <td className="font-data px-5 py-3 text-right text-[var(--text-mute)]">
                    {d.doseNo ? `n° ${d.doseNo}` : "—"}
                    {d.doseMl ? (
                      <span className="ml-1 text-[10px]">
                        {d.doseMl.toString().replace(".", ",")} mL
                      </span>
                    ) : null}
                    {d.route ? (
                      <span className="ml-1 text-[10px]" title={ROUTE_LABELS[d.route]}>
                        {d.route}
                      </span>
                    ) : null}
                  </td>
                  <td className="font-data px-5 py-3 text-[11px] text-[var(--text-faint)]">
                    {d.lot ?? "—"}
                  </td>
                  <td className="px-5 py-3 text-xs text-[var(--text-faint)]">
                    {d.site ?? "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="px-5 pb-4 text-xs text-[var(--text-faint)]">
          Le point d&apos;interrogation marque une lecture incertaine du carnet papier
          manuscrit. La donnée est consignée, pas présentée comme sûre.
        </p>
      </Card>

      <Card>
        <CardHeader title="Épisodes" aside={`${episodes.length}`} />
        <div className="space-y-4 p-5">
          <p className="text-xs leading-relaxed text-[var(--text-mute)]">
            Quatre médicaments prescrits le même jour racontent un épisode, pas quatre
            traitements indépendants. Le regroupement se fait sur trois jours.
          </p>
          {episodes.map((e) => (
            <div
              key={e.date}
              className="rounded-lg border border-[var(--border)] p-4"
            >
              <p className="font-data text-xs text-[var(--text-mute)]">{e.date}</p>
              <ul className="mt-2 space-y-1">
                {e.items.map((item, i) => (
                  <li key={`${item.drug}-${i}`} className="text-sm">
                    {item.drug}
                    {item.category ? (
                      <span className="ml-2 text-xs text-[var(--text-faint)]">
                        {item.category}
                      </span>
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Card>

      <Card>
        <CardHeader title="Ordonnances" aside={`${prescriptions.length}`} />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[620px] text-sm">
            <thead>
              <tr className="text-left text-[var(--text-mute)]">
                <th className="px-5 py-3 font-normal">Date</th>
                <th className="px-5 py-3 font-normal">Médicament</th>
                <th className="px-5 py-3 font-normal">Dosage</th>
                <th className="px-5 py-3 font-normal">Catégorie</th>
                <th className="px-5 py-3 font-normal">Pharmacie</th>
                <th className="px-5 py-3 text-right font-normal">Statut</th>
              </tr>
            </thead>
            <tbody>
              {prescriptions.map((p) => (
                <tr key={p.id} className="border-t border-[var(--border)]">
                  <td className="font-data px-5 py-3 text-xs">{p.prescribedOn ?? "—"}</td>
                  <td className="px-5 py-3">{p.drug}</td>
                  <td className="font-data px-5 py-3 text-xs text-[var(--text-mute)]">
                    {[p.strength, p.form].filter(Boolean).join(" · ") || "—"}
                  </td>
                  <td className="px-5 py-3 text-xs text-[var(--text-mute)]">
                    {p.category ?? "—"}
                  </td>
                  <td className="px-5 py-3 text-xs text-[var(--text-faint)]">
                    {p.pharmacy ?? "—"}
                  </td>
                  <td
                    className={`font-data px-5 py-3 text-right text-xs ${
                      p.status === "not_dispensed"
                        ? "text-[var(--text-faint)]"
                        : p.status === "active"
                          ? "text-[var(--amber)]"
                          : "text-[var(--text-mute)]"
                    }`}
                  >
                    {STATUS_RX[p.status] ?? p.status}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </main>
  );
}
