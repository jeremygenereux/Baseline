import type { ComponentPropsWithoutRef, ReactNode } from "react";

type Tone = "default" | "red" | "amber" | "voltra";
type Signal = "none" | "amber" | "red";

/**
 * La lueur permanente est réservée à ce qui porte un signal.
 *
 * Partout, elle deviendrait un fond et cesserait de vouloir dire quelque chose
 * — la couleur encode l'urgence (§7.2), elle ne décore pas.
 */
const SIGNAL_CLASS: Record<Signal, string> = {
  none: "",
  amber: "card--signal-amber",
  red: "card--signal-red",
};

const TONE_CLASS: Record<Tone, string> = {
  default: "",
  red: "card--alert-red",
  amber: "card--alert-amber",
  voltra: "card--voltra",
};

export function Card({
  children,
  tone = "default",
  signal = "none",
  interactive = false,
  className = "",
  ...rest
}: {
  children: ReactNode;
  tone?: Tone;
  /** Lueur permanente — uniquement quand la carte porte une alerte. */
  signal?: Signal;
  /** La carte s'ouvre : elle s'allume au survol et prend le curseur. */
  interactive?: boolean;
  className?: string;
  // Le reste part sur le `div` : sans ça, une carte cliquable s'allumait au
  // survol mais n'ouvrait rien — `role`, `onClick` et `tabIndex` n'atteignaient
  // jamais le DOM.
} & Omit<ComponentPropsWithoutRef<"div">, "className" | "children">) {
  return (
    <div
      {...rest}
      className={`card ${TONE_CLASS[tone]} ${SIGNAL_CLASS[signal]} ${
        interactive ? "card--interactive" : ""
      } ${className} scroll-mt-24`}
    >
      {children}
    </div>
  );
}

export function CardHeader({ title, aside }: { title: string; aside?: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-[var(--border)] px-5 py-4">
      <h2 className="font-display text-sm tracking-wide uppercase">{title}</h2>
      {aside ? <div className="font-data text-xs text-[var(--text-mute)]">{aside}</div> : null}
    </div>
  );
}
