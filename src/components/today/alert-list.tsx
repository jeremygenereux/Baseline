import type { Alert, Severity } from "@/lib/types";

const MARK: Record<Severity, { glyph: string; color: string }> = {
  red: { glyph: "🔴", color: "var(--red)" },
  amber: { glyph: "🟠", color: "var(--amber)" },
  info: { glyph: "ℹ️", color: "var(--text-mute)" },
  positive: { glyph: "✅", color: "var(--primary)" },
};

/** §6.1 — alertes actives, les plus graves d'abord. */
export function AlertList({ alerts }: { alerts: Alert[] }) {
  return (
    <div className="card h-full p-6">
      <p className="font-data text-xs tracking-[0.2em] text-[var(--text-mute)]">
        ALERTES ACTIVES
      </p>

      {alerts.length === 0 ? (
        <p className="mt-4 text-sm text-[var(--text-faint)]">
          Aucune alerte. Une règle silencieuse faute de mesure n&apos;est pas un feu vert —
          vérifie que les mesures sont à jour.
        </p>
      ) : (
        <ul className="mt-4 space-y-4">
          {alerts.map((alert) => {
            const mark = MARK[alert.severity];
            return (
              <li key={alert.ruleId} className="flex gap-3">
                <span aria-hidden className="mt-0.5 shrink-0 text-xs">
                  {mark.glyph}
                </span>
                <div className="min-w-0">
                  <p className="text-sm" style={{ color: mark.color }}>
                    {alert.title}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--text-mute)]">
                    {alert.body}
                  </p>
                  <p className="font-data mt-1 text-[11px] text-[var(--text-faint)]">
                    {alert.ruleId}
                    {alert.sourceRef ? ` · ${alert.sourceRef}` : ""}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
