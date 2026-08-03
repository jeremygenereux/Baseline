import type { ReactNode } from "react";

type Tone = "default" | "red" | "amber" | "voltra";

const TONE_CLASS: Record<Tone, string> = {
  default: "",
  red: "card--alert-red",
  amber: "card--alert-amber",
  voltra: "card--voltra",
};

export function Card({
  children,
  tone = "default",
  className = "",
}: {
  children: ReactNode;
  tone?: Tone;
  className?: string;
}) {
  return <div className={`card ${TONE_CLASS[tone]} ${className}`}>{children}</div>;
}

export function CardHeader({ title, aside }: { title: string; aside?: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-[var(--border)] px-5 py-4">
      <h2 className="font-display text-sm tracking-wide uppercase">{title}</h2>
      {aside ? <div className="font-data text-xs text-[var(--text-mute)]">{aside}</div> : null}
    </div>
  );
}
