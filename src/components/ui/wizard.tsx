"use client";

import { useCallback, useMemo, useState, type ReactNode } from "react";

/**
 * BASELINE — saisie en plusieurs étapes.
 *
 * Le bilan sanguin demandait cent quatre-vingt-trois champs sur une seule page.
 * Personne ne remplit ça : on abandonne au tiers, et l'app se retrouve avec un
 * bilan à moitié saisi qui pèse dans les moyennes.
 *
 * Une étape par groupe, une barre qui dit où l'on en est, et surtout : **on peut
 * sauter**. Un rapport de laboratoire ne contient jamais tous les marqueurs du
 * catalogue, et exiger de traverser une section vide pour atteindre la suivante
 * est la meilleure façon de faire renoncer.
 *
 * Le mode rapide reste : `⌘K` mène toujours au formulaire à plat.
 */

export interface WizardStep {
  id: string;
  label: string;
  hint?: string;
  content: ReactNode;
  /**
   * Message d'erreur si l'étape ne peut pas être quittée, `null` sinon.
   * Une étape sans validation se franchit toujours.
   */
  validate?: () => string | null;
}

export function Wizard({
  steps,
  onSubmit,
  submitLabel,
  pending = false,
  submitDisabled = false,
  footer,
}: {
  steps: WizardStep[];
  onSubmit: () => void;
  submitLabel: string;
  pending?: boolean;
  /**
   * Empêche l'envoi final sans bloquer la navigation.
   *
   * Confondre les deux — comme le faisait la première version — rendait le
   * bouton « Continuer » indisponible dès l'étape 1 tant qu'aucun marqueur
   * n'était rempli : l'assistant devenait infranchissable.
   */
  submitDisabled?: boolean;
  /** Rendu sous les boutons, à toutes les étapes — bandeau de résultat. */
  footer?: ReactNode;
}) {
  const [index, setIndex] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [visited, setVisited] = useState<Set<number>>(() => new Set([0]));

  const step = steps[index];
  const last = index === steps.length - 1;
  const progress = ((index + 1) / steps.length) * 100;

  const goTo = useCallback(
    (next: number) => {
      setIndex(next);
      setError(null);
      setVisited((v) => new Set(v).add(next));
    },
    [],
  );

  const advance = useCallback(() => {
    const message = step.validate?.() ?? null;
    if (message) {
      setError(message);
      return;
    }
    if (!last) {
      goTo(index + 1);
      return;
    }
    if (submitDisabled) {
      setError("Rien à enregistrer pour l'instant.");
      return;
    }
    onSubmit();
  }, [step, last, onSubmit, goTo, index, submitDisabled]);

  const jumpable = useMemo(
    () => steps.map((_, i) => i <= index || visited.has(i)),
    [steps, index, visited],
  );

  return (
    <div
      className="space-y-5"
      onKeyDown={(e) => {
        // Entrée avance, sauf dans une zone de texte multiligne.
        if (e.key === "Enter" && (e.target as HTMLElement).tagName !== "TEXTAREA") {
          e.preventDefault();
          advance();
        }
      }}
    >
      <div>
        <div className="flex items-baseline justify-between gap-3">
          <p className="font-data text-xs tracking-[0.16em] text-[var(--text-faint)]">
            ÉTAPE {index + 1} / {steps.length}
          </p>
          <p className="font-data text-[11px] text-[var(--text-faint)]">{step.label}</p>
        </div>
        <div className="mt-2 h-1 overflow-hidden rounded-full bg-[var(--border)]">
          <div
            className="h-1 rounded-full bg-[var(--primary)] transition-[width] duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>
        {/* Les pastilles permettent de revenir sur une étape déjà vue sans
            refaire tout le parcours. */}
        <nav className="mt-3 flex flex-wrap gap-1.5" aria-label="Étapes">
          {steps.map((s, i) => (
            <button
              key={s.id}
              type="button"
              disabled={!jumpable[i]}
              onClick={() => goTo(i)}
              aria-current={i === index ? "step" : undefined}
              className={`h-1.5 w-6 rounded-full transition-colors duration-[120ms] disabled:cursor-not-allowed ${
                i === index
                  ? "bg-[var(--primary)]"
                  : jumpable[i]
                    ? "bg-[var(--border-hi)] hover:bg-[var(--primary-dim)]"
                    : "bg-[var(--border)]"
              }`}
              title={s.label}
            />
          ))}
        </nav>
      </div>

      <div>
        <h2 className="font-display text-lg tracking-tight">{step.label}</h2>
        {step.hint ? (
          <p className="mt-1 text-xs leading-relaxed text-[var(--text-mute)]">{step.hint}</p>
        ) : null}
      </div>

      <div className="space-y-4">{step.content}</div>

      {error ? <p className="text-xs text-[var(--red)]">{error}</p> : null}

      <div className="flex flex-wrap items-center gap-3 border-t border-[var(--border)] pt-4">
        <button
          type="button"
          onClick={() => goTo(Math.max(0, index - 1))}
          disabled={index === 0 || pending}
          className="rounded-lg border border-[var(--border)] px-4 py-2 text-sm text-[var(--text-mute)] transition-colors duration-[120ms] hover:border-[var(--border-hi)] hover:text-[var(--text)] disabled:opacity-30"
        >
          ← Retour
        </button>

        <button
          type="button"
          onClick={advance}
          disabled={pending || (last && submitDisabled)}
          className="rounded-lg border border-[var(--primary-dim)] bg-[var(--primary-dim)]/15 px-4 py-2 text-sm text-[var(--primary)] transition-colors duration-[120ms] hover:bg-[var(--primary-dim)]/30 disabled:opacity-40"
        >
          {pending ? "Enregistrement…" : last ? submitLabel : "Continuer →"}
        </button>

        {!last ? (
          <button
            type="button"
            onClick={() => goTo(index + 1)}
            disabled={pending}
            className="text-xs text-[var(--text-faint)] underline transition-colors duration-[120ms] hover:text-[var(--text-mute)]"
          >
            Passer cette étape
          </button>
        ) : null}

        <span className="font-data ml-auto text-[10px] text-[var(--text-faint)]">
          Entrée pour avancer
        </span>
      </div>

      {footer}
    </div>
  );
}
