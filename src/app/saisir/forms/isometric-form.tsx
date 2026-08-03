"use client";

import { useMemo, useState, useTransition } from "react";
import { useForm } from "react-hook-form";

import { saveIsometric, type SaveResult } from "@/app/saisir/actions";
import { NumberField, Segmented, TextField, SubmitButton } from "@/components/ui/form-controls";
import { ResultBanner } from "@/components/ui/result-banner";
import { isometricSchema } from "@/lib/schemas/entry";
import {
  applyServerFieldErrors,
  applyZodIssues,
  localDateTimeValue,
  toNumber,
} from "@/lib/schemas/form-utils";
import {
  THRESHOLDS,
  preventiveBlockForMaxTest,
  validateIsometricAttempt,
  type IsometricValidityContext,
  type ValidityFlagId,
} from "@/lib/rules/validity";
import type { IsoTestType, Side } from "@/lib/types";

const TEST_TYPES = [
  { value: "imtp", label: "IMTP" },
  { value: "knee_ext", label: "Extension genou" },
  { value: "hip_add", label: "Adduction" },
  { value: "hip_abd", label: "Abduction" },
] as const satisfies readonly { value: IsoTestType; label: string }[];

const SIDES = [
  { value: "bilateral", label: "Bilatéral" },
  { value: "left", label: "Gauche" },
  { value: "right", label: "Droite" },
] as const satisfies readonly { value: Side; label: string }[];

interface FormValues {
  performedAt: string;
  attemptNo: string;
  peakForceN: string;
  rfd100ms: string;
  timeToPeakS: string;
  impulse100ms: string;
  relativeForcePct: string;
  testDurationS: string;
  bodyweightKg: string;
  notes: string;
}

export function IsometricForm({
  context,
  setups,
}: {
  context: IsometricValidityContext;
  setups: { id: string; label: string; testType: IsoTestType }[];
}) {
  const [testType, setTestType] = useState<IsoTestType>("imtp");
  const [side, setSide] = useState<Side>("bilateral");
  const [setupId, setSetupId] = useState<string | null>(null);
  const [result, setResult] = useState<SaveResult | null>(null);
  const [overridden, setOverridden] = useState(false);
  const [pending, startTransition] = useTransition();

  const {
    register,
    handleSubmit,
    watch,
    reset,
    setError,
    formState: { errors },
  } = useForm<FormValues>({
    defaultValues: {
      performedAt: localDateTimeValue(),
      attemptNo: "1",
      peakForceN: "",
      rfd100ms: "",
      timeToPeakS: "",
      impulse100ms: "",
      relativeForcePct: "",
      testDurationS: "10",
      bodyweightKg: context.lastBodyScanWeightKg?.toString() ?? "",
      notes: "",
    },
  });

  const values = watch();

  // §5.3 — l'avertissement s'affiche AVANT le formulaire.
  const block = preventiveBlockForMaxTest(context.rhrToday, context.rhrBaseline);

  // Les mêmes portes que le serveur, exécutées à la frappe (§6.6).
  const liveFlags = useMemo(() => {
    const attempt = {
      id: "live",
      performedAt: values.performedAt || new Date().toISOString(),
      testType,
      side,
      attemptNo: toNumber(values.attemptNo) ?? 1,
      setupId,
      peakForceN: toNumber(values.peakForceN) ?? 0,
      rfd100ms: toNumber(values.rfd100ms),
      timeToPeakS: toNumber(values.timeToPeakS),
      impulse100ms: toNumber(values.impulse100ms),
      relativeForcePct: toNumber(values.relativeForcePct),
      testDurationS: toNumber(values.testDurationS),
      bodyweightKg: toNumber(values.bodyweightKg),
    };
    const { flags } = validateIsometricAttempt(attempt, context);
    return new Map(flags.map((f) => [f.id as ValidityFlagId, f]));
  }, [values, testType, side, setupId, context]);

  function gateFor(id: ValidityFlagId, touched: boolean) {
    const flag = liveFlags.get(id);
    if (flag) return { status: "fail" as const, code: id, message: flag.message };
    if (!touched) return { status: "idle" as const };
    return { status: "ok" as const, code: id };
  }

  const onSubmit = handleSubmit((raw) => {
    setResult(null);
    const payload = {
      performedAt: raw.performedAt,
      testType,
      side,
      attemptNo: raw.attemptNo,
      setupId,
      peakForceN: raw.peakForceN,
      rfd100ms: raw.rfd100ms,
      timeToPeakS: raw.timeToPeakS,
      impulse100ms: raw.impulse100ms,
      relativeForcePct: raw.relativeForcePct,
      testDurationS: raw.testDurationS,
      bodyweightKg: raw.bodyweightKg,
      notes: raw.notes || null,
    };

    const parsed = isometricSchema.safeParse(payload);
    if (!parsed.success) {
      applyZodIssues(parsed.error, setError);
      return;
    }

    startTransition(async () => {
      const res = await saveIsometric(payload);
      setResult(res);
      applyServerFieldErrors(res.fieldErrors, setError);
      if (res.ok) {
        const next = String((toNumber(raw.attemptNo) ?? 1) + 1);
        reset({ ...raw, attemptNo: next, peakForceN: "", rfd100ms: "", timeToPeakS: "", impulse100ms: "", relativeForcePct: "" });
      }
    });
  });

  if (block.blocked && !overridden) {
    return (
      <div className="space-y-4">
        <div className="card card--alert-red space-y-3 p-5">
          <h2 className="font-display text-lg text-[var(--red)]">{block.title}</h2>
          <p className="text-sm text-[var(--text-mute)]">{block.body}</p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <a
              href="/saisir"
              className="flex-1 rounded-lg border border-[var(--primary-dim)] bg-[var(--primary-dim)]/20 px-4 py-3 text-center text-sm font-medium text-[var(--primary)]"
            >
              {block.actions[0]}
            </a>
            <button
              type="button"
              onClick={() => setOverridden(true)}
              className="flex-1 rounded-lg border border-[var(--border)] px-4 py-3 text-sm text-[var(--text-mute)] transition-colors duration-[120ms] hover:border-[var(--border-hi)] hover:text-[var(--text)]"
            >
              {block.actions[1]}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const relevantSetups = setups.filter((s) => s.testType === testType);

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      {block.blocked ? (
        <div className="rounded-lg border border-[var(--red)]/40 bg-[var(--red)]/10 px-4 py-3">
          <p className="text-xs text-[var(--red)]">
            Conditions défavorables assumées — cet essai sera marqué invalide (V_ILLNESS).
          </p>
        </div>
      ) : null}

      <Segmented label="Type de test" options={TEST_TYPES} value={testType} onChange={setTestType} />
      <Segmented label="Côté" options={SIDES} value={side} onChange={setSide} />

      {relevantSetups.length > 0 ? (
        <Segmented
          label="Montage"
          options={relevantSetups.map((s) => ({ value: s.id, label: s.label }))}
          value={setupId ?? relevantSetups[0].id}
          onChange={setSetupId}
        />
      ) : null}

      <TextField
        label="Date et heure"
        type="datetime-local"
        error={errors.performedAt?.message}
        {...register("performedAt")}
      />

      <NumberField
        label="Pic de force"
        unit="N"
        placeholder="1008"
        error={errors.peakForceN?.message}
        {...register("peakForceN")}
      />

      <NumberField
        label="Temps jusqu'au pic"
        unit="s"
        hint={`Le pic doit arriver en 2-4 s. Au-delà de ${THRESHOLDS.RAMP_MAX_TIME_TO_PEAK_S} s, l'essai est invalide.`}
        error={errors.timeToPeakS?.message}
        gate={gateFor("V_RAMP", values.timeToPeakS !== "")}
        {...register("timeToPeakS")}
      />

      <NumberField
        label="Impulsion 100 ms"
        unit="N·s"
        hint={`Sous ${THRESHOLDS.ONSET_MIN_IMPULSE_100MS} N·s, aucun onset explosif détecté.`}
        error={errors.impulse100ms?.message}
        gate={gateFor("V_ONSET", values.impulse100ms !== "")}
        {...register("impulse100ms")}
      />

      <NumberField
        label="RFD 100 ms"
        unit="N/s"
        error={errors.rfd100ms?.message}
        {...register("rfd100ms")}
      />

      <div className="grid grid-cols-2 gap-4">
        <NumberField
          label="Force relative"
          unit="%"
          error={errors.relativeForcePct?.message}
          {...register("relativeForcePct")}
        />
        <NumberField
          label="Essai n°"
          error={errors.attemptNo?.message}
          {...register("attemptNo")}
        />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <NumberField
          label="Durée du test"
          unit="s"
          error={errors.testDurationS?.message}
          {...register("testDurationS")}
        />
        <NumberField
          label="Poids dans l'appareil"
          unit="kg"
          hint={
            context.lastBodyScanWeightKg == null
              ? undefined
              : `Balance : ${context.lastBodyScanWeightKg} kg`
          }
          error={errors.bodyweightKg?.message}
          gate={gateFor("V_BODYWEIGHT", values.bodyweightKg !== "")}
          {...register("bodyweightKg")}
        />
      </div>

      <ResultBanner result={result} />

      <SubmitButton pending={pending}>Enregistrer l&apos;essai</SubmitButton>

      <p className="text-xs text-[var(--text-faint)]">
        Il faut {THRESHOLDS.MIN_VALID_ATTEMPTS} essais valides par type et par côté pour que la
        série compte. Les essais restent provisoires jusque-là.
      </p>
    </form>
  );
}
