"use client";

import type { InputHTMLAttributes, ReactNode } from "react";
import { forwardRef, useId } from "react";

/**
 * §6.6 — une seule colonne, gros champs, clavier numérique, pas de menus
 * déroulants imbriqués. §7.3 — le mono sur toutes les valeurs numériques.
 */

/**
 * Indicateur d'écart repris des rapports de labo (§7.1) : chaque valeur porte
 * son verdict dans une colonne dédiée.
 */
export type GateStatus = "idle" | "ok" | "fail";

export interface GateHint {
  status: GateStatus;
  /** Court, affiché à droite du champ : `V_RAMP`, `AH`, `CB`… */
  code?: string;
  /** Phrase complète, affichée sous le champ. */
  message?: string;
}

const GATE_TEXT: Record<GateStatus, string> = {
  idle: "text-[var(--text-faint)]",
  ok: "text-[var(--primary)]",
  fail: "text-[var(--red)]",
};

function Label({ htmlFor, children }: { htmlFor: string; children: ReactNode }) {
  return (
    <label htmlFor={htmlFor} className="text-sm text-[var(--text-mute)]">
      {children}
    </label>
  );
}

interface NumberFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "type"> {
  label: string;
  unit?: string;
  hint?: string;
  error?: string;
  gate?: GateHint;
}

export const NumberField = forwardRef<HTMLInputElement, NumberFieldProps>(
  function NumberField({ label, unit, hint, error, gate, className = "", ...props }, ref) {
    const id = useId();
    const failed = gate?.status === "fail" || Boolean(error);
    // L'anneau de focus prend la couleur du verdict : un anneau vert sur un
    // champ en échec brouillerait le signal que la bordure rouge porte.
    const border = failed
      ? "border-[var(--red)] focus-within:ring-[var(--red)]/40"
      : "border-[var(--border)] focus-within:border-[var(--border-hi)] focus-within:ring-[var(--primary)]/40";

    return (
      <div className="space-y-1.5">
        <div className="flex items-baseline justify-between gap-3">
          <Label htmlFor={id}>{label}</Label>
          {gate?.code ? (
            <span className={`font-data text-[11px] tracking-wide ${GATE_TEXT[gate.status]}`}>
              {gate.code}
            </span>
          ) : null}
        </div>

        <div
          className={`flex items-center rounded-lg border bg-[var(--surface-hi)] transition-colors duration-[120ms] focus-within:ring-2 ${border}`}
        >
          <input
            id={id}
            ref={ref}
            type="text"
            inputMode="decimal"
            autoComplete="off"
            className={`font-data w-full bg-transparent px-3 py-3 text-lg outline-none placeholder:text-[var(--text-faint)] ${className}`}
            {...props}
          />
          {unit ? (
            <span className="font-data px-3 text-sm text-[var(--text-faint)]">{unit}</span>
          ) : null}
        </div>

        {error ? (
          <p className="text-xs text-[var(--red)]">{error}</p>
        ) : gate?.message ? (
          <p className={`text-xs ${GATE_TEXT[gate.status]}`}>{gate.message}</p>
        ) : hint ? (
          <p className="text-xs text-[var(--text-faint)]">{hint}</p>
        ) : null}
      </div>
    );
  },
);

interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  hint?: string;
}

export const TextField = forwardRef<HTMLInputElement, TextFieldProps>(function TextField(
  { label, error, hint, type = "text", className = "", ...props },
  ref,
) {
  const id = useId();
  const isData = type === "date" || type === "datetime-local";
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <div
        className={`flex items-center rounded-lg border bg-[var(--surface-hi)] transition-colors duration-[120ms] focus-within:ring-2 ${
          error
            ? "border-[var(--red)] focus-within:ring-[var(--red)]/40"
            : "border-[var(--border)] focus-within:border-[var(--border-hi)] focus-within:ring-[var(--primary)]/40"
        }`}
      >
        <input
          id={id}
          ref={ref}
          type={type}
          autoComplete="off"
          className={`w-full bg-transparent px-3 py-3 outline-none placeholder:text-[var(--text-faint)] ${
            isData ? "font-data text-base" : "text-base"
          } ${className}`}
          {...props}
        />
      </div>
      {error ? (
        <p className="text-xs text-[var(--red)]">{error}</p>
      ) : hint ? (
        <p className="text-xs text-[var(--text-faint)]">{hint}</p>
      ) : null}
    </div>
  );
});

/** Remplace les menus déroulants : tout est visible d'un coup d'œil (§6.6). */
export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div className="space-y-1.5">
      <span className="text-sm text-[var(--text-mute)]">{label}</span>
      <div className="flex flex-wrap gap-2">
        {options.map((opt) => {
          const active = opt.value === value;
          return (
            <button
              key={opt.value}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(opt.value)}
              className={`rounded-lg border px-3 py-2 text-sm transition-colors duration-[120ms] ${
                active
                  ? "border-[var(--primary-dim)] bg-[var(--primary-dim)]/15 text-[var(--primary)]"
                  : "border-[var(--border)] bg-[var(--surface-hi)] text-[var(--text-mute)] hover:border-[var(--border-hi)] hover:text-[var(--text)]"
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function Toggle({
  label,
  checked,
  onChange,
  hint,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  hint?: string;
}) {
  return (
    <div className="space-y-1.5">
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`flex w-full items-center justify-between rounded-lg border px-3 py-3 text-left transition-colors duration-[120ms] ${
          checked
            ? "border-[var(--amber)]/50 bg-[var(--amber)]/10"
            : "border-[var(--border)] bg-[var(--surface-hi)]"
        }`}
      >
        <span className="text-sm">{label}</span>
        <span
          className={`font-data text-xs ${checked ? "text-[var(--amber)]" : "text-[var(--text-faint)]"}`}
        >
          {checked ? "OUI" : "NON"}
        </span>
      </button>
      {hint ? <p className="text-xs text-[var(--text-faint)]">{hint}</p> : null}
    </div>
  );
}

export function SubmitButton({
  children,
  pending,
  disabled,
}: {
  children: ReactNode;
  pending?: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      type="submit"
      disabled={pending || disabled}
      className="w-full rounded-lg border border-[var(--primary-dim)] bg-[var(--primary-dim)]/20 px-4 py-3 font-medium text-[var(--primary)] transition-colors duration-[120ms] hover:bg-[var(--primary-dim)]/30 disabled:cursor-not-allowed disabled:opacity-40"
    >
      {pending ? "Enregistrement…" : children}
    </button>
  );
}
