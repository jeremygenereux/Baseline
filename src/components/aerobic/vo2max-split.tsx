import { fr } from "@/lib/rules/validity";
import type { Vo2maxDecomposition } from "@/lib/rules/vo2max";

/**
 * §4.3 — « Toujours afficher le VO₂max relatif ET absolu côte à côte. Un
 * changement de poids déplace le ratio sans qu'aucune adaptation
 * physiologique n'ait eu lieu. »
 *
 * La carte affiche l'identité `Δ relatif = Δ absolu + effet du poids`, avec
 * l'effet du poids isolé en chiffre.
 */

function signed(value: number, digits = 1): string {
  return `${value >= 0 ? "+" : ""}${fr(value, digits)} %`;
}

function toneOf(value: number): string {
  if (value > 1) return "var(--primary)";
  if (value < -1) return "var(--amber)";
  return "var(--text-mute)";
}

export function Vo2maxSplit({
  decomposition,
  fromInvalid,
  flags,
}: {
  decomposition: Vo2maxDecomposition | null;
  fromInvalid: boolean;
  flags: string[];
}) {
  if (!decomposition) {
    return (
      <p className="text-sm text-[var(--text-faint)]">
        Il faut deux tests aérobies pour décomposer une évolution.
      </p>
    );
  }

  const { from, to, relDeltaPct, absDeltaPct, weightEffectPct, weightDeltaPct } =
    decomposition;

  return (
    <div className="space-y-5">
      {/* Relatif et absolu, côte à côte — jamais l'un sans l'autre. */}
      <div className="grid grid-cols-1 gap-px bg-[var(--border)] sm:grid-cols-2">
        {[
          {
            title: "RELATIF",
            unit: "mL/kg/min",
            before: fr(from.rel, 1),
            after: fr(to.rel, 1),
            delta: relDeltaPct,
            note: "ce que montre un tracker naïf",
          },
          {
            title: "ABSOLU",
            unit: "mL/min",
            before: String(from.abs),
            after: String(to.abs),
            delta: absDeltaPct,
            note: "la réalité physiologique",
          },
        ].map((card) => (
          <div key={card.title} className="bg-[var(--surface)] p-5">
            <p className="font-data text-[11px] tracking-[0.16em] text-[var(--text-mute)]">
              {card.title}
            </p>
            <p className="font-data mt-2 text-3xl" style={{ color: toneOf(card.delta) }}>
              {card.after}
              <span className="ml-1 text-xs text-[var(--text-faint)]">{card.unit}</span>
            </p>
            <p className="font-data mt-1 text-sm" style={{ color: toneOf(card.delta) }}>
              {signed(card.delta)}
              <span className="ml-2 text-xs text-[var(--text-faint)]">
                depuis {card.before}
              </span>
            </p>
            <p className="mt-2 text-xs text-[var(--text-faint)]">{card.note}</p>
          </div>
        ))}
      </div>

      {/* La décomposition : Δ relatif = Δ absolu + effet du poids */}
      <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-hi)] p-5">
        <p className="font-data text-[11px] tracking-[0.16em] text-[var(--text-mute)]">
          DÉCOMPOSITION
        </p>
        <div className="font-data mt-3 flex flex-wrap items-baseline gap-x-3 gap-y-2 text-sm">
          <span style={{ color: toneOf(relDeltaPct) }}>{signed(relDeltaPct)}</span>
          <span className="text-[var(--text-faint)]">relatif</span>
          <span className="text-[var(--text-faint)]">=</span>
          <span style={{ color: toneOf(absDeltaPct) }}>{signed(absDeltaPct)}</span>
          <span className="text-[var(--text-faint)]">absolu</span>
          <span className="text-[var(--text-faint)]">
            {weightEffectPct >= 0 ? "+" : "−"}
          </span>
          <span className="text-[var(--amber)]">
            {fr(Math.abs(weightEffectPct), 1)} %
          </span>
          <span className="text-[var(--text-faint)]">effet du poids</span>
        </div>
        <p className="mt-3 text-xs leading-relaxed text-[var(--text-mute)]">
          Le poids est passé de {fr(from.weightKg, 1)} à {fr(to.weightKg, 1)} kg (
          {signed(weightDeltaPct)}). À capacité absolue égale, cela suffit à déplacer le
          ratio de {fr(Math.abs(weightEffectPct), 1)} points.
        </p>
      </div>

      {fromInvalid ? (
        <div className="card card--alert-red p-4">
          <p className="text-sm text-[var(--red)]">
            Le test le plus récent est invalide
            {flags.length ? ` (${flags.join(", ")})` : ""}.
          </p>
          <p className="mt-1 text-xs text-[var(--text-mute)]">
            La décomposition est affichée parce qu&apos;elle documente ce qui s&apos;est
            passé, mais elle ne mesure pas ta capacité actuelle. Refaire le test en
            conditions valides avant d&apos;en tirer une conclusion.
          </p>
        </div>
      ) : null}
    </div>
  );
}
