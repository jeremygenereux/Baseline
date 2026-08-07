import Link from "next/link";

import { Card, CardHeader } from "@/components/ui/card";
import { MarkerRow, MarkerTableHead } from "@/components/biology/marker-row";
import type { BiologySnapshot, PanelKind } from "@/lib/data/biology";
import { FULL_WEIGHT_DAYS, sortByConcern } from "@/lib/rules/biology";

/**
 * Les bilans, à l'intérieur du Dossier.
 *
 * Ils y sont chez eux : un bilan sanguin n'est pas une mesure quotidienne qu'on
 * suit, c'est un document qu'on relit. Le mettre à côté du carnet de
 * vaccination et des ordonnances rassemble enfin ce qui est *écrit sur soi*.
 */

const KINDS: { key: PanelKind; label: string }[] = [
  { key: "blood", label: "Bilan sanguin" },
  { key: "cpet", label: "Épreuve d'effort" },
];

export function BiologySection({
  snapshot,
  kind,
}: {
  snapshot: BiologySnapshot;
  kind: PanelKind;
}) {
  const { latest, panels } = snapshot;

  const abnormal = latest ? latest.readings.filter((r) => r.flag !== "N") : [];
  const outsideOptimal = latest
    ? latest.readings.filter((r) => r.flag === "N" && r.outsideOptimal)
    : [];

  const byCategory = new Map<string, typeof abnormal>();
  for (const reading of latest?.readings ?? []) {
    const list = byCategory.get(reading.category) ?? [];
    list.push(reading);
    byCategory.set(reading.category, list);
  }

  return (
    <>
      <Card id="biologie">
        <CardHeader
          title="Biologie"
          aside={`${panels.length} bilan${panels.length > 1 ? "s" : ""}`}
        />
        <div className="p-5">
          <nav className="flex flex-wrap gap-2" aria-label="Type de bilan">
            {KINDS.map((k) => (
              <Link
                key={k.key}
                href={`/dossier?type=${k.key}#biologie`}
                className={`rounded-lg border px-3 py-1.5 text-xs transition-colors duration-[120ms] ${
                  kind === k.key
                    ? "border-[var(--primary-dim)] bg-[var(--primary-dim)]/15 text-[var(--primary)]"
                    : "border-[var(--border)] text-[var(--text-mute)] hover:border-[var(--border-hi)] hover:text-[var(--text)]"
                }`}
              >
                {k.label}
              </Link>
            ))}
          </nav>

          {panels.length > 1 ? (
            <nav className="mt-3 flex flex-wrap gap-2" aria-label="Choix du bilan">
              {panels.map((p) => (
                <Link
                  key={p.id}
                  href={`/dossier?type=${kind}&panel=${p.id}#biologie`}
                  className={`font-data rounded-lg border px-3 py-1.5 text-[11px] transition-colors duration-[120ms] ${
                    latest?.panel.id === p.id
                      ? "border-[var(--primary-dim)] text-[var(--primary)]"
                      : "border-[var(--border)] text-[var(--text-mute)] hover:border-[var(--border-hi)]"
                  }`}
                >
                  {p.drawnOn}
                  {p.lab ? ` · ${p.lab}` : ""}
                </Link>
              ))}
            </nav>
          ) : null}

          {!latest ? (
            <p className="mt-5 text-sm text-[var(--text-mute)]">
              Aucun bilan enregistré.{" "}
              <Link
                href={`/saisir?f=${kind}`}
                className="text-[var(--primary)] underline"
              >
                En saisir un
              </Link>
              .
            </p>
          ) : (
            <>
              <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
                <Stat label="Marqueurs" value={String(latest.readings.length)} />
                <Stat
                  label="Hors plage"
                  value={String(abnormal.length)}
                  tone={abnormal.length > 0 ? "amber" : "default"}
                />
                <Stat label="Hors cible" value={String(outsideOptimal.length)} />
                <Stat
                  label="Fraîcheur"
                  value={`${latest.panel.ageDays} j`}
                  tone={latest.panel.ageDays > FULL_WEIGHT_DAYS ? "amber" : "default"}
                />
              </div>

              <p className="font-data mt-3 text-xs text-[var(--text-mute)]">
                {latest.panel.drawnOn}
                {latest.panel.lab ? ` · ${latest.panel.lab}` : ""}
                {latest.panel.fasting ? " · à jeun" : ""}
                {latest.panel.protocol ? ` · ${latest.panel.protocol}` : ""}
              </p>

              {latest.panel.ageDays > FULL_WEIGHT_DAYS ? (
                <p className="mt-2 text-xs leading-relaxed text-[var(--amber)]">
                  Ce bilan a plus de six mois : ses valeurs comptent moins qu&apos;un
                  prélèvement récent, et l&apos;app le pondère en conséquence.
                </p>
              ) : null}

              {latest.panel.reportUrl ? (
                <a
                  href={latest.panel.reportUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-3 inline-block text-xs text-[var(--primary)] underline"
                >
                  Ouvrir le rapport original (PDF)
                </a>
              ) : null}
            </>
          )}
        </div>
      </Card>

      {abnormal.length > 0 ? (
        <Card signal="amber">
          <CardHeader title="À regarder" aside={`${abnormal.length}`} />
          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] text-sm">
              <MarkerTableHead />
              <tbody>
                {sortByConcern(abnormal).map((r) => (
                  <MarkerRow key={r.code} reading={r} />
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      ) : null}

      {[...byCategory.entries()].map(([category, readings]) => (
        <Card key={category}>
          <CardHeader title={category} aside={`${readings.length}`} />
          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] text-sm">
              <MarkerTableHead />
              <tbody>
                {readings.map((r) => (
                  <MarkerRow key={r.code} reading={r} />
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      ))}

      {latest ? (
        <p className="px-1 text-xs leading-relaxed text-[var(--text-faint)]">
          Les plages de référence sont celles imprimées sur le rapport quand elles y
          figurent, et celles du catalogue sinon — un astérisque le signale. La bande de
          longévité est plus étroite que la normale clinique : « hors cible » ne veut pas
          dire « anormal ». BaseLine n&apos;est pas un dispositif médical.
        </p>
      ) : null}
    </>
  );
}

function Stat({
  label,
  value,
  tone = "default",
}: {
  label: string;
  value: string;
  tone?: "default" | "amber";
}) {
  return (
    <div>
      <p className="text-[10px] tracking-wide text-[var(--text-faint)] uppercase">{label}</p>
      <p className={`font-data mt-1 text-lg ${tone === "amber" ? "text-[var(--amber)]" : ""}`}>
        {value}
      </p>
    </div>
  );
}
