"use client";

import { useEffect, useState } from "react";

import { ProtocolFigure } from "@/components/saisir/protocol-figure";
import { Wizard, type WizardStep } from "@/components/ui/wizard";
import type { Protocol, ProtocolStep } from "@/lib/protocols";

/**
 * Un test guidé : le protocole d'abord, la saisie ensuite.
 *
 * L'ordre n'est pas cosmétique. Demander les chiffres avant d'expliquer le
 * geste produit des chiffres pris n'importe comment — et rien à l'écran ne le
 * signalera jamais. Une donnée mal mesurée n'est pas imprécise, elle est fausse.
 */
export function GuidedTest({
  protocol,
  inputSteps,
  onSubmit,
  submitLabel,
  pending,
  submitDisabled,
  footer,
}: {
  protocol: Protocol;
  /** Les étapes de saisie, fournies par le formulaire. */
  inputSteps: WizardStep[];
  onSubmit: () => void;
  submitLabel: string;
  pending?: boolean;
  submitDisabled?: boolean;
  footer?: React.ReactNode;
}) {
  // Les identifiants sont préfixés par leur origine : un protocole et un
  // formulaire peuvent légitimement nommer tous deux une étape « mesures », et
  // React ne saurait alors plus les distinguer.
  const steps: WizardStep[] = [
    {
      id: "intro",
      label: "Ce que ce test mesure",
      content: <Intro protocol={protocol} />,
    },
    ...protocol.steps.map((step) => ({
      id: `protocole:${step.id}`,
      label: step.title,
      content: <Step step={step} />,
    })),
    ...inputSteps.map((step) => ({ ...step, id: `saisie:${step.id}` })),
  ];

  return (
    <Wizard
      steps={steps}
      onSubmit={onSubmit}
      submitLabel={submitLabel}
      pending={pending}
      submitDisabled={submitDisabled}
      footer={footer}
    />
  );
}

function Intro({ protocol }: { protocol: Protocol }) {
  return (
    <div className="space-y-4">
      <p className="text-sm leading-relaxed text-[var(--text-mute)]">{protocol.purpose}</p>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <p className="text-[10px] tracking-wide text-[var(--text-faint)] uppercase">
            Durée
          </p>
          <p className="font-data mt-1 text-sm">≈ {protocol.estimatedMin} min</p>
        </div>
        <div>
          <p className="text-[10px] tracking-wide text-[var(--text-faint)] uppercase">
            À refaire
          </p>
          <p className="font-data mt-1 text-sm">{protocol.cadence}</p>
        </div>
      </div>

      <div>
        <p className="text-[10px] tracking-wide text-[var(--text-faint)] uppercase">
          Ce qu&apos;il te faut
        </p>
        <ul className="mt-2 space-y-1">
          {protocol.equipment.map((item) => (
            <li key={item} className="flex gap-2 text-sm text-[var(--text-mute)]">
              <span aria-hidden className="text-[var(--primary)]">·</span>
              {item}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function Step({ step }: { step: ProtocolStep }) {
  return (
    <div className="space-y-4">
      {step.figure ? <ProtocolFigure figure={step.figure} /> : null}

      <ol className="space-y-2">
        {step.instructions.map((line, i) => (
          <li key={line} className="flex gap-3 text-sm">
            <span className="font-data mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-[var(--border-hi)] text-[10px] text-[var(--text-faint)]">
              {i + 1}
            </span>
            <span className="leading-relaxed">{line}</span>
          </li>
        ))}
      </ol>

      {step.durationSec ? <Timer seconds={step.durationSec} /> : null}

      {/* Le pourquoi, pas la consigne : c'est lui qui la fait suivre. */}
      {step.why ? (
        <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-hi)] p-3">
          <p className="text-[10px] tracking-wide text-[var(--text-faint)] uppercase">
            Si tu rates cette étape
          </p>
          <p className="mt-1 text-xs leading-relaxed text-[var(--text-mute)]">{step.why}</p>
        </div>
      ) : null}
    </div>
  );
}

/**
 * La minuterie des étapes d'attente.
 *
 * Cinq minutes assis sans rien faire, ça ne s'estime pas — on les compte. Sans
 * ça, « cinq minutes » devient deux, et la tension mesurée n'est plus une
 * tension de repos.
 */
function Timer({ seconds }: { seconds: number }) {
  const [left, setLeft] = useState(seconds);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (!running || left <= 0) return;
    const id = setInterval(() => setLeft((v) => Math.max(0, v - 1)), 1000);
    return () => clearInterval(id);
  }, [running, left]);

  const done = left === 0;
  const mm = Math.floor(left / 60);
  const ss = left % 60;

  return (
    <div className="flex flex-wrap items-center gap-3 rounded-lg border border-[var(--border)] p-3">
      <span
        className="font-data text-2xl"
        style={{ color: done ? "var(--primary)" : "var(--text)" }}
      >
        {mm}:{String(ss).padStart(2, "0")}
      </span>
      <button
        type="button"
        onClick={() => {
          if (done) {
            setLeft(seconds);
            setRunning(true);
          } else {
            setRunning((v) => !v);
          }
        }}
        className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs transition-colors duration-[120ms] hover:border-[var(--primary)]"
      >
        {done ? "Recommencer" : running ? "Pause" : "Démarrer"}
      </button>
      {done ? (
        <span className="text-xs text-[var(--primary)]">Temps écoulé — tu peux continuer.</span>
      ) : null}
    </div>
  );
}
