"use client";

import { useState, useTransition } from "react";

import { saveWellbeing, type SaveResult } from "@/app/saisir/actions";
import { GuidedTest } from "@/components/saisir/guided-test";
import { TextField } from "@/components/ui/form-controls";
import { ResultBanner } from "@/components/ui/result-banner";
import type { WizardStep } from "@/components/ui/wizard";
import { protocolFor } from "@/lib/protocols";
import { WHO5_CHOICES, WHO5_QUESTIONS, who5Score } from "@/lib/schemas/entry";
import { localDateValue } from "@/lib/schemas/form-utils";

/**
 * WHO-5, une question par écran.
 *
 * Les cinq questions sur une seule page invitent à répondre en bloc — la main
 * descend la colonne sans lire. Une question par écran force à lire chacune,
 * et c'est le seul écart au questionnaire papier qu'on se permette : le texte
 * des questions et l'échelle sont ceux de l'OMS, mot pour mot.
 */

const UNANSWERED = -1;

export function WellbeingForm() {
  const [measuredOn, setMeasuredOn] = useState(localDateValue());
  const [answers, setAnswers] = useState<number[]>(Array(5).fill(UNANSWERED));
  const [notes, setNotes] = useState("");
  const [result, setResult] = useState<SaveResult | null>(null);
  const [pending, startTransition] = useTransition();

  const complete = answers.every((a) => a !== UNANSWERED);
  const score = complete
    ? who5Score({ q1: answers[0], q2: answers[1], q3: answers[2], q4: answers[3], q5: answers[4] })
    : null;

  const questionStep = (index: number): WizardStep => ({
    id: `q${index + 1}`,
    label: `Question ${index + 1} sur 5`,
    hint: "Au cours des deux dernières semaines…",
    content: (
      <div className="space-y-4">
        <p className="text-base leading-relaxed">« {WHO5_QUESTIONS[index]} »</p>
        <div className="space-y-2" role="radiogroup" aria-label={WHO5_QUESTIONS[index]}>
          {WHO5_CHOICES.map((choice) => {
            const selected = answers[index] === choice.value;
            return (
              <button
                key={choice.value}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() =>
                  setAnswers((prev) => prev.map((v, i) => (i === index ? choice.value : v)))
                }
                className={`flex w-full items-center justify-between rounded-lg border px-4 py-3 text-left text-sm transition-colors duration-[120ms] ${
                  selected
                    ? "border-[var(--primary)] bg-[var(--primary-dim)]/15 text-[var(--primary)]"
                    : "border-[var(--border)] text-[var(--text-mute)] hover:border-[var(--border-hi)] hover:text-[var(--text)]"
                }`}
              >
                {choice.label}
                <span className="font-data text-[10px] text-[var(--text-faint)]">
                  {choice.value}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    ),
    validate: () =>
      answers[index] === UNANSWERED ? "Choisis la réponse la plus proche." : null,
  });

  const inputSteps: WizardStep[] = [
    ...WHO5_QUESTIONS.map((_, i) => questionStep(i)),
    {
      id: "recap",
      label: "Ton score",
      content: (
        <div className="space-y-4">
          <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-hi)] p-4">
            <p className="text-[10px] tracking-wide text-[var(--text-faint)] uppercase">
              WHO-5
            </p>
            <p className="font-data mt-1 text-3xl">
              {score ?? "—"}
              <span className="ml-1 text-sm text-[var(--text-faint)]">/100</span>
            </p>
            <p className="mt-2 text-xs leading-relaxed text-[var(--text-mute)]">
              {score == null
                ? "Réponds aux cinq questions pour obtenir un score."
                : score < 52
                  ? "Sous 52, l'OMS parle de bien-être faible. Un point bas isolé est une donnée ; deux semaines sous ce seuil sont un signal — parles-en à quelqu'un."
                  : "Au-dessus du seuil OMS de 52. C'est la tendance d'une fois à l'autre qui informe, pas le chiffre isolé."}
            </p>
          </div>

          <TextField
            label="Date"
            type="date"
            value={measuredOn}
            onChange={(e) => setMeasuredOn(e.target.value)}
          />
          <TextField
            label="Notes"
            placeholder="Ce qui a marqué la période — facultatif"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>
      ),
    },
  ];

  return (
    <GuidedTest
      protocol={protocolFor("wellbeing")!}
      inputSteps={inputSteps}
      onSubmit={() => {
        setResult(null);
        startTransition(async () => {
          const res = await saveWellbeing({
            measuredOn,
            q1: answers[0],
            q2: answers[1],
            q3: answers[2],
            q4: answers[3],
            q5: answers[4],
            notes: notes || null,
          });
          setResult(res);
        });
      }}
      submitLabel="Enregistrer le score"
      pending={pending}
      submitDisabled={!complete || !measuredOn}
      footer={<ResultBanner result={result} />}
    />
  );
}
