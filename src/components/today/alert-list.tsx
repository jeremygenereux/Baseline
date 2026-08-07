import type { Alert, Severity } from "@/lib/types";

/**
 * Pas d'emoji.
 *
 * Un emoji se rend avec la police système — il jure avec Archivo et Martian
 * Mono, et son dessin change d'une plateforme à l'autre. Un trait dessiné en
 * SVG tient la charte du §7.2, où c'est la couleur qui encode la gravité.
 */
const MARK: Record<Severity, { color: string; shape: "bar" | "ring" | "dot" | "check" }> = {
  red: { color: "var(--red)", shape: "bar" },
  amber: { color: "var(--amber)", shape: "bar" },
  info: { color: "var(--text-mute)", shape: "ring" },
  positive: { color: "var(--primary)", shape: "check" },
};

function Mark({ severity }: { severity: Severity }) {
  const { color, shape } = MARK[severity];

  return (
    <svg viewBox="0 0 12 12" className="mt-1 h-3 w-3 shrink-0" aria-hidden focusable="false">
      {shape === "bar" ? (
        <rect x="4.5" y="0" width="3" height="12" rx="1.5" fill={color} />
      ) : shape === "ring" ? (
        <>
          <circle cx="6" cy="6" r="5" fill="none" stroke={color} strokeWidth="1.5" />
          <rect x="5.25" y="5" width="1.5" height="4" rx="0.75" fill={color} />
          <rect x="5.25" y="2.5" width="1.5" height="1.5" rx="0.75" fill={color} />
        </>
      ) : (
        <path
          d="M2 6.4 L4.8 9.2 L10 3.4"
          fill="none"
          stroke={color}
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
}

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
                <Mark severity={alert.severity} />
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
