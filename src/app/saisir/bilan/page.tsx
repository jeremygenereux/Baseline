import Link from "next/link";

import { Card } from "@/components/ui/card";
import { loadBilan } from "@/lib/data/bilan";
import { totalMinutes, monthlyProtocols } from "@/lib/protocols";

export const dynamic = "force-dynamic";

/**
 * Le bilan mensuel — les quatre tests, dans l'ordre où ils doivent être faits.
 *
 * L'ordre n'est pas une préférence de mise en page : un IMTP fausse la tension
 * et gonfle les circonférences pour l'heure qui suit. Ce qui se mesure au repos
 * passe donc avant ce qui fatigue.
 *
 * Chaque test reste faisable seul, et chacun se saute : un bilan à moitié fait
 * vaut mieux qu'un bilan reporté.
 */
export default async function BilanPage() {
  const day = new Date().toLocaleDateString("en-CA");
  const { steps, doneCount } = await loadBilan(day);
  const total = totalMinutes(monthlyProtocols());
  const next = steps.find((s) => !s.doneToday);

  return (
    <main className="mx-auto w-full max-w-xl flex-1 px-4 py-8 sm:px-6">
      <header className="mb-6">
        <Link
          href="/saisir"
          className="font-data text-xs text-[var(--text-mute)] transition-colors duration-[120ms] hover:text-[var(--text)]"
        >
          ← Saisie rapide
        </Link>
        <h1 className="font-display mt-2 text-2xl tracking-tight">Bilan mensuel</h1>
        <p className="mt-2 text-sm leading-relaxed text-[var(--text-mute)]">
          Quatre tests, <span className="font-data">≈ {total} min</span>. À faire dans
          l&apos;ordre : ce qui se mesure au repos avant ce qui fatigue. Chacun se saute.
        </p>
      </header>

      <Card className="mb-5 px-5 py-4">
        <div className="flex items-baseline justify-between">
          <p className="text-[10px] tracking-wide text-[var(--text-faint)] uppercase">
            Aujourd&apos;hui
          </p>
          <p className="font-data text-sm">
            {doneCount}
            <span className="text-[var(--text-faint)]"> / {steps.length}</span>
          </p>
        </div>
        <div className="mt-3 flex gap-1.5" aria-hidden>
          {steps.map((s) => (
            <span
              key={s.protocol.key}
              className="h-1 flex-1 rounded-full"
              style={{
                background: s.doneToday ? "var(--primary)" : "var(--border)",
              }}
            />
          ))}
        </div>
      </Card>

      <ol className="space-y-2">
        {steps.map((step, i) => (
          <li key={step.protocol.key}>
            <Link
              href={`${step.href}&bilan=1`}
              className="card card--interactive flex items-start gap-4 px-5 py-4"
            >
              <span
                className="font-data mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-[10px]"
                style={{
                  borderColor: step.doneToday ? "var(--primary)" : "var(--border-hi)",
                  color: step.doneToday ? "var(--primary)" : "var(--text-faint)",
                }}
              >
                {step.doneToday ? "✓" : i + 1}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm">{step.protocol.label}</span>
                <span className="mt-1 block text-xs leading-relaxed text-[var(--text-faint)]">
                  {step.protocol.purpose}
                </span>
                <span className="font-data mt-2 block text-[10px] text-[var(--text-faint)]">
                  ≈ {step.protocol.estimatedMin} min · <Anciennete step={step} />
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ol>

      {next ? (
        <Link
          href={`${next.href}&bilan=1`}
          className="card card--interactive mt-5 block px-5 py-4 text-center text-sm"
          style={{ borderColor: "var(--primary-dim)" }}
        >
          {doneCount === 0 ? "Commencer le bilan" : "Reprendre"} — {next.protocol.label} →
        </Link>
      ) : (
        <p className="mt-5 text-center text-sm text-[var(--primary)]">
          Bilan complet pour aujourd&apos;hui.
        </p>
      )}
    </main>
  );
}

/** Dire « jamais » plutôt que rien : une mesure absente est une information. */
function Anciennete({ step }: { step: Awaited<ReturnType<typeof loadBilan>>["steps"][number] }) {
  if (step.daysAgo == null) return <>jamais fait</>;
  if (step.daysAgo === 0) return <>fait aujourd&apos;hui</>;
  if (step.daysAgo === 1) return <>hier</>;
  return <>il y a {step.daysAgo} j</>;
}
