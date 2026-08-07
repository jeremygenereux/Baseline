import { FLAG_LABELS, type EvaluatedReading } from "@/lib/rules/biology";
import { fr } from "@/lib/rules/validity";

/**
 * §7.1 — la ligne de rapport de laboratoire : valeur, plage de référence, et
 * indicateur d'écart dans une colonne dédiée.
 *
 * « Ce n'est pas de la décoration rétro : c'est le langage que mes vrais
 * rapports médicaux utilisent déjà, et il encode précisément ce que l'app doit
 * communiquer. »
 */

const FLAG_STYLE: Record<EvaluatedReading["flag"], string> = {
  XB: "text-[var(--red)]",
  XH: "text-[var(--red)]",
  CB: "text-[var(--red)]",
  AB: "text-[var(--amber)]",
  N: "text-[var(--text-faint)]",
  AH: "text-[var(--amber)]",
  CH: "text-[var(--red)]",
};

function decimals(value: number): number {
  if (Math.abs(value) >= 100) return 0;
  if (Math.abs(value) >= 10) return 1;
  return 2;
}

function formatRange(low: number | null, high: number | null): string {
  if (low == null && high == null) return "—";
  if (low == null) return `≤ ${fr(high!, decimals(high!))}`;
  if (high == null) return `≥ ${fr(low, decimals(low))}`;
  return `${fr(low, decimals(low))}–${fr(high, decimals(high))}`;
}

/** Curseur situant la valeur dans sa plage. */
function RangeBar({ reading }: { reading: EvaluatedReading }) {
  const { position, flag } = reading;
  if (position == null) {
    return <div className="h-1 rounded-full bg-[var(--surface-hi)]" aria-hidden />;
  }

  const color =
    flag === "N"
      ? reading.outsideOptimal
        ? "var(--text-mute)"
        : "var(--primary)"
      : flag === "AB" || flag === "AH"
        ? "var(--amber)"
        : "var(--red)";

  return (
    <div className="relative h-1 rounded-full bg-[var(--surface-hi)]" aria-hidden>
      {/* Plage visée, quand elle est plus étroite que la plage clinique */}
      {reading.optimal.low != null &&
      reading.optimal.high != null &&
      reading.range.low != null &&
      reading.range.high != null ? (
        <div
          className="absolute inset-y-0 rounded-full bg-[var(--primary-dim)]/25"
          style={{
            left: `${Math.max(0, ((reading.optimal.low - reading.range.low) / (reading.range.high - reading.range.low)) * 100)}%`,
            right: `${Math.max(0, ((reading.range.high - reading.optimal.high) / (reading.range.high - reading.range.low)) * 100)}%`,
          }}
        />
      ) : null}
      <div
        className="absolute top-1/2 h-2.5 w-[3px] -translate-y-1/2 rounded-full"
        style={{ left: `${position * 100}%`, background: color }}
      />
    </div>
  );
}

export function MarkerRow({ reading }: { reading: EvaluatedReading }) {
  return (
    <tr className="border-t border-[var(--border)]">
      <td className="px-5 py-3">
        <span className="text-sm">{reading.label}</span>
        {reading.outsideOptimal ? (
          <span className="ml-2 text-[10px] text-[var(--text-mute)]">hors cible</span>
        ) : null}
        {reading.disagreesWithLab ? (
          <span
            className="ml-2 text-[10px] text-[var(--amber)]"
            title="Notre lecture diffère du drapeau imprimé par le laboratoire"
          >
            ≠ labo
          </span>
        ) : null}
      </td>

      <td className="font-data px-5 py-3 text-right">
        {fr(reading.value, decimals(reading.value))}
        {reading.unit ? (
          <span className="ml-1 text-[10px] text-[var(--text-faint)]">{reading.unit}</span>
        ) : null}
      </td>

      <td className="font-data px-5 py-3 text-right text-xs text-[var(--text-mute)]">
        {formatRange(reading.range.low, reading.range.high)}
        {/* L'astérisque ne se justifie que s'il Y A une plage venue du
            catalogue. Sur un tiret, il annoncerait une plage inexistante. */}
        {!reading.rangeFromLab &&
        (reading.range.low != null || reading.range.high != null) ? (
          <span
            className="ml-1 text-[10px] text-[var(--text-faint)]"
            title="Plage du catalogue — le rapport n'en fournissait pas"
          >
            *
          </span>
        ) : null}
      </td>

      <td className="w-32 px-5 py-3">
        <RangeBar reading={reading} />
      </td>

      <td
        className={`font-data px-5 py-3 text-right text-xs ${FLAG_STYLE[reading.flag]}`}
        title={FLAG_LABELS[reading.flag]}
      >
        {reading.flag === "N" ? "·" : reading.flag}
      </td>
    </tr>
  );
}

export function MarkerTableHead() {
  return (
    <thead>
      <tr className="text-left text-[var(--text-mute)]">
        <th className="px-5 py-3 font-normal">Marqueur</th>
        <th className="px-5 py-3 text-right font-normal">Valeur</th>
        <th className="px-5 py-3 text-right font-normal">Référence</th>
        <th className="px-5 py-3 font-normal" />
        <th className="px-5 py-3 text-right font-normal">Écart</th>
      </tr>
    </thead>
  );
}
