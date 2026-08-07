"use client";

import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";

import { saveBloodPressure, type SaveResult } from "@/app/saisir/actions";
import { GuidedTest } from "@/components/saisir/guided-test";
import { NumberField, Segmented, TextField } from "@/components/ui/form-controls";
import { ResultBanner } from "@/components/ui/result-banner";
import type { WizardStep } from "@/components/ui/wizard";
import { protocolFor } from "@/lib/protocols";
import { bloodPressureSchema } from "@/lib/schemas/entry";
import { applyServerFieldErrors, applyZodIssues, localDateValue, toNumber } from "@/lib/schemas/form-utils";

/**
 * Tension artérielle, en test guidé.
 *
 * Le protocole précède la saisie : une tension prise le bras ballant surestime
 * de cinq à dix millimètres, et rien à l'écran ne le dirait jamais.
 */

interface Values {
  measuredOn: string;
  sys1: string;
  dia1: string;
  sys2: string;
  dia2: string;
  sys3: string;
  dia3: string;
  pulse: string;
  notes: string;
}

export function BloodPressureForm() {
  const [arm, setArm] = useState<"gauche" | "droit">("gauche");
  const [result, setResult] = useState<SaveResult | null>(null);
  const [pending, startTransition] = useTransition();

  const {
    register,
    handleSubmit,
    watch,
    setError,
    formState: { errors },
  } = useForm<Values>({ defaultValues: { measuredOn: localDateValue() } as Values });

  const v = watch();
  const s2 = toNumber(v.sys2);
  const d2 = toNumber(v.dia2);
  const s3 = toNumber(v.sys3);
  const d3 = toNumber(v.dia3);
  const moyenne =
    s2 != null && d2 != null && s3 != null && d3 != null
      ? { sys: Math.round((s2 + s3) / 2), dia: Math.round((d2 + d3) / 2) }
      : null;

  const onSubmit = handleSubmit((raw) => {
    setResult(null);
    const payload = { ...raw, arm };
    const parsed = bloodPressureSchema.safeParse(payload);
    if (!parsed.success) {
      applyZodIssues(parsed.error, setError);
      return;
    }
    startTransition(async () => {
      const res = await saveBloodPressure(payload);
      setResult(res);
      applyServerFieldErrors(res.fieldErrors, setError);
    });
  });

  const pair = (n: 1 | 2 | 3, label: string, hint?: string) => (
    <div className="space-y-2">
      <p className="text-sm">
        {label}
        {hint ? <span className="ml-2 text-xs text-[var(--text-faint)]">{hint}</span> : null}
      </p>
      <div className="grid grid-cols-2 gap-4">
        <NumberField
          label="Systolique"
          unit="mmHg"
          error={errors[`sys${n}` as keyof Values]?.message}
          {...register(`sys${n}` as keyof Values)}
        />
        <NumberField
          label="Diastolique"
          unit="mmHg"
          error={errors[`dia${n}` as keyof Values]?.message}
          {...register(`dia${n}` as keyof Values)}
        />
      </div>
    </div>
  );

  const inputSteps: WizardStep[] = [
    {
      id: "contexte",
      label: "Quand et où",
      content: (
        <>
          <TextField
            label="Date"
            type="date"
            error={errors.measuredOn?.message}
            {...register("measuredOn")}
          />
          <Segmented
            label="Bras mesuré"
            options={[
              { value: "gauche", label: "Gauche" },
              { value: "droit", label: "Droit" },
            ]}
            value={arm}
            onChange={setArm}
          />
          <p className="text-xs leading-relaxed text-[var(--text-faint)]">
            Garde le même bras d&apos;une fois à l&apos;autre. Un écart de dix
            millimètres entre les deux bras est courant et normal — mais alterner rend
            la série illisible.
          </p>
        </>
      ),
      validate: () => (v.measuredOn ? null : "Il faut une date."),
    },
    {
      id: "mesures",
      label: "Les trois mesures",
      hint: "Dans l'ordre où tu les as prises.",
      content: (
        <>
          {pair(1, "Première mesure", "facultative — elle n'entre pas dans la moyenne")}
          {pair(2, "Deuxième mesure")}
          {pair(3, "Troisième mesure")}
          <NumberField label="Pouls" unit="bpm" {...register("pulse")} />

          {/* Le calcul se montre pendant la saisie : c'est ce qui rend visible
              que la première mesure est écartée. */}
          <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-hi)] p-3">
            <p className="text-[10px] tracking-wide text-[var(--text-faint)] uppercase">
              Ce qui sera enregistré
            </p>
            <p className="font-data mt-1 text-lg">
              {moyenne ? `${moyenne.sys}/${moyenne.dia}` : "—"}
              <span className="ml-2 text-xs text-[var(--text-faint)]">mmHg</span>
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[var(--text-mute)]">
              La moyenne des deux dernières mesures. La première est écartée : c&apos;est
              une réaction au brassard, pas une tension de repos.
            </p>
          </div>
        </>
      ),
      validate: () =>
        moyenne ? null : "Les deuxième et troisième mesures sont nécessaires.",
    },
    {
      id: "notes",
      label: "Notes",
      hint: "Ce qui pourrait expliquer une valeur inhabituelle.",
      content: (
        <TextField
          label="Notes"
          placeholder="Mal dormi, stress, café malgré tout…"
          {...register("notes")}
        />
      ),
    },
  ];

  return (
    <GuidedTest
      protocol={protocolFor("blood-pressure")!}
      inputSteps={inputSteps}
      onSubmit={() => void onSubmit()}
      submitLabel="Enregistrer la tension"
      pending={pending}
      submitDisabled={moyenne == null}
      footer={<ResultBanner result={result} />}
    />
  );
}
