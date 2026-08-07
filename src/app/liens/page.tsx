import Link from "next/link";

import { Card, CardHeader } from "@/components/ui/card";
import { FindingRow } from "@/components/health/finding-row";
import { GoalTracker } from "@/components/health/goal-tracker";
import { ANALYSIS_DAYS, GOAL_WINDOW_DAYS, loadLinks } from "@/lib/data/links";
import { MIN_PAIRS, Q_THRESHOLD } from "@/lib/rules/correlation";
import { FAMILY_LABEL, HYPOTHESES } from "@/lib/rules/hypotheses";
import type { Finding } from "@/lib/rules/links";

export const dynamic = "force-dynamic";

const nf = new Intl.NumberFormat("fr-CA");

export default async function Liens() {
  const today = new Date().toLocaleDateString("en-CA");
  const { findings, summary, goals, coveredDays } = await loadLinks(today);

  const byFamily = new Map<string, Finding[]>();
  for (const f of findings) {
    const list = byFamily.get(f.hypothesis.family) ?? [];
    list.push(f);
    byFamily.set(f.hypothesis.family, list);
  }

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 space-y-4 px-4 py-8 sm:px-6">
      <header className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="font-display text-2xl tracking-tight">Liens</h1>
        <p className="font-data text-xs text-[var(--text-mute)]">
          {HYPOTHESES.length} hypothèses · {nf.format(coveredDays)} jours de données
        </p>
      </header>

      {/* Ce que l'écran ne prétend pas faire. En tête, pas en bas de page. */}
      <Card>
        <div className="space-y-3 p-5">
          <p className="text-sm leading-relaxed text-[var(--text-mute)]">
            <span className="text-[var(--text)]">Une corrélation n&apos;est pas une cause.</span>{" "}
            Deux mesures qui montent ensemble peuvent dépendre d&apos;une troisième, ou se
            suivre par coïncidence. Cet écran mesure des associations ; il ne dit à aucun
            moment que l&apos;une produit l&apos;autre.
          </p>
          <p className="text-xs leading-relaxed text-[var(--text-faint)]">
            BaseLine ne cherche pas de liens : elle en vérifie. Croiser les 70 mesures du
            catalogue entre elles ferait près de 5 000 tests, dont 250 ressortiraient
            « significatifs » sans qu&apos;aucun ne soit vrai. Seules les{" "}
            {HYPOTHESES.length} hypothèses déclarées d&apos;avance, avec leur justification
            physiologique, sont testées — et le lot entier subit une correction de
            Benjamini-Hochberg. Il faut au moins {MIN_PAIRS} jours appariés pour qu&apos;un
            lien soit calculé, et une valeur q sous {Q_THRESHOLD.toString().replace(".", ",")}{" "}
            pour qu&apos;il soit retenu.
          </p>
          <p className="text-xs leading-relaxed text-[var(--text-faint)]">
            Une limite qu&apos;on ne peut pas corriger, seulement dire : les séries
            physiologiques quotidiennes sont autocorrélées — le sommeil d&apos;hier
            ressemble à celui d&apos;avant-hier. Le nombre de jours surestime donc
            l&apos;information réellement indépendante, et les valeurs p sont optimistes.
            Traite un lien retenu comme une piste à confirmer, pas comme un résultat.
          </p>
        </div>
      </Card>

      {summary.tested === 0 ? (
        <Card>
          <div className="p-8 text-center">
            <p className="text-sm text-[var(--text-mute)]">
              Pas encore assez de données pour tester quoi que ce soit.
            </p>
            <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-[var(--text-faint)]">
              Il faut au moins {MIN_PAIRS} jours où les deux mesures d&apos;une hypothèse
              existent. Un import Apple Santé couvrant quelques mois suffit à en activer la
              plupart.
            </p>
            <Link
              href="/importer"
              className="mt-4 inline-block rounded-lg border border-[var(--primary)] px-4 py-2 text-sm text-[var(--primary)] transition-colors duration-[120ms] hover:bg-[var(--primary)] hover:text-black"
            >
              Importer un export →
            </Link>
          </div>
        </Card>
      ) : (
        <Card>
          <CardHeader title="Bilan" aside={`${summary.tested} testées`} />
          <div className="grid grid-cols-2 gap-4 p-5 sm:grid-cols-4">
            <Stat label="Retenus" value={summary.retenus} tone="primary" />
            <Stat label="Contraires" value={summary.contraires} tone="amber" />
            <Stat label="Non concluants" value={summary.nonConcluants} />
            <Stat label="Données manquantes" value={summary.insuffisants} />
          </div>
          <p className="px-5 pb-4 text-xs leading-relaxed text-[var(--text-faint)]">
            « Non concluant » ne veut pas dire « aucun lien » : sur une fenêtre de{" "}
            {ANALYSIS_DAYS} jours, un lien réel mais ténu reste indiscernable du hasard.
          </p>
        </Card>
      )}

      {goals.length > 0 ? (
        <Card id="objectifs">
          <CardHeader title="Tenue des objectifs" aside={`${GOAL_WINDOW_DAYS} derniers jours`} />
          <div className="grid grid-cols-1 gap-3 p-5 sm:grid-cols-2">
            {goals.map((g) => (
              <GoalTracker key={g.metric} tracking={g} />
            ))}
          </div>
          <p className="px-5 pb-4 text-xs leading-relaxed text-[var(--text-faint)]">
            Un jour sans mesure n&apos;est pas un échec : il sort du dénominateur au lieu de
            compter contre toi. C&apos;est pourquoi chaque taux affiche le nombre de jours
            sur lequel il porte.
          </p>
        </Card>
      ) : null}

      {[...byFamily.entries()].map(([family, list]) => (
        <Card key={family} id={family}>
          <CardHeader
            title={FAMILY_LABEL[family as keyof typeof FAMILY_LABEL] ?? family}
            aside={`${list.length} hypothèse${list.length > 1 ? "s" : ""}`}
          />
          <div className="space-y-3 p-5">
            {list.map((f) => (
              <FindingRow key={f.hypothesis.id} finding={f} />
            ))}
          </div>
        </Card>
      ))}
    </main>
  );
}

function Stat({
  label,
  value,
  tone = "default",
}: {
  label: string;
  value: number;
  tone?: "default" | "primary" | "amber";
}) {
  const color =
    tone === "primary"
      ? "text-[var(--primary)]"
      : tone === "amber"
        ? "text-[var(--amber)]"
        : "";
  return (
    <div>
      <p className="text-[10px] tracking-wide text-[var(--text-faint)] uppercase">{label}</p>
      <p className={`font-data mt-1 text-xl ${color}`}>{value}</p>
    </div>
  );
}
