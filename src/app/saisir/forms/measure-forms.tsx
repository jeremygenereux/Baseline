"use client";

import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";

import { saveBodyScan, saveJump, type SaveResult } from "@/app/saisir/actions";
import { NumberField, Segmented, TextField, SubmitButton } from "@/components/ui/form-controls";
import { ResultBanner } from "@/components/ui/result-banner";
import { bodyScanSchema, jumpSchema } from "@/lib/schemas/entry";
import {
  applyServerFieldErrors,
  applyZodIssues,
  localDateTimeValue,
} from "@/lib/schemas/form-utils";

// ─────────────────────────────────────────────────────────────
// Scan corporel
// ─────────────────────────────────────────────────────────────

interface ScanValues {
  measuredAt: string;
  weightKg: string;
  fatPct: string;
  fatMassKg: string;
  muscleMassKg: string;
  boneMassKg: string;
  waterPct: string;
  muscleTrunkKg: string;
  muscleArmLKg: string;
  muscleArmRKg: string;
  muscleLegLKg: string;
  muscleLegRKg: string;
  fatTrunkKg: string;
  fatArmLKg: string;
  fatArmRKg: string;
  fatLegLKg: string;
  fatLegRKg: string;
}

export function BodyScanForm() {
  const [result, setResult] = useState<SaveResult | null>(null);
  const [showSegmental, setShowSegmental] = useState(false);
  const [pending, startTransition] = useTransition();

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<ScanValues>({
    defaultValues: { measuredAt: localDateTimeValue() } as ScanValues,
  });

  const onSubmit = handleSubmit((raw) => {
    setResult(null);
    const parsed = bodyScanSchema.safeParse(raw);
    if (!parsed.success) {
      applyZodIssues(parsed.error, setError);
      return;
    }
    startTransition(async () => {
      const res = await saveBodyScan(raw);
      setResult(res);
      applyServerFieldErrors(res.fieldErrors, setError);
    });
  });

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <TextField
        label="Date et heure"
        type="datetime-local"
        error={errors.measuredAt?.message}
        {...register("measuredAt")}
      />

      <NumberField
        label="Poids"
        unit="kg"
        placeholder="74.3"
        error={errors.weightKg?.message}
        {...register("weightKg")}
      />

      <div className="grid grid-cols-2 gap-4">
        <NumberField label="Masse grasse" unit="%" error={errors.fatPct?.message} {...register("fatPct")} />
        <NumberField label="Masse grasse" unit="kg" error={errors.fatMassKg?.message} {...register("fatMassKg")} />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <NumberField label="Masse musculaire" unit="kg" error={errors.muscleMassKg?.message} {...register("muscleMassKg")} />
        <NumberField label="Eau" unit="%" error={errors.waterPct?.message} {...register("waterPct")} />
      </div>

      <button
        type="button"
        onClick={() => setShowSegmental((v) => !v)}
        className="w-full rounded-lg border border-[var(--border)] px-4 py-2.5 text-sm text-[var(--text-mute)] transition-colors duration-[120ms] hover:border-[var(--border-hi)] hover:text-[var(--text)]"
      >
        {showSegmental ? "Masquer le segmentaire" : "Saisir le segmentaire (10 champs)"}
      </button>

      {showSegmental ? (
        <div className="space-y-4 rounded-lg border border-[var(--border)] p-4">
          <p className="font-data text-xs tracking-wide text-[var(--text-faint)]">MUSCLE (kg)</p>
          <NumberField label="Tronc" unit="kg" {...register("muscleTrunkKg")} />
          <div className="grid grid-cols-2 gap-4">
            <NumberField label="Bras G" unit="kg" {...register("muscleArmLKg")} />
            <NumberField label="Bras D" unit="kg" {...register("muscleArmRKg")} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <NumberField label="Jambe G" unit="kg" {...register("muscleLegLKg")} />
            <NumberField label="Jambe D" unit="kg" {...register("muscleLegRKg")} />
          </div>

          <p className="font-data pt-2 text-xs tracking-wide text-[var(--text-faint)]">GRAS (kg)</p>
          <NumberField label="Tronc" unit="kg" {...register("fatTrunkKg")} />
          <div className="grid grid-cols-2 gap-4">
            <NumberField label="Bras G" unit="kg" {...register("fatArmLKg")} />
            <NumberField label="Bras D" unit="kg" {...register("fatArmRKg")} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <NumberField label="Jambe G" unit="kg" {...register("fatLegLKg")} />
            <NumberField label="Jambe D" unit="kg" {...register("fatLegRKg")} />
          </div>
        </div>
      ) : null}

      <ResultBanner result={result} />
      <SubmitButton pending={pending}>Enregistrer le scan</SubmitButton>

      <p className="text-xs text-[var(--text-faint)]">
        La bio-impédance varie au jour le jour avec l&apos;hydratation et le glycogène : les
        écrans affichent la moyenne 7 jours, jamais la valeur brute.
      </p>
    </form>
  );
}

// ─────────────────────────────────────────────────────────────
// Saut
// ─────────────────────────────────────────────────────────────

interface JumpValues {
  performedAt: string;
  a1: string;
  a2: string;
  a3: string;
}

export function JumpForm() {
  const [protocol, setProtocol] = useState<"CMJ" | "SJ" | "DJ">("CMJ");
  const [result, setResult] = useState<SaveResult | null>(null);
  const [pending, startTransition] = useTransition();

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<JumpValues>({
    defaultValues: { performedAt: localDateTimeValue(), a1: "", a2: "", a3: "" },
  });

  const onSubmit = handleSubmit((raw) => {
    setResult(null);
    const payload = {
      performedAt: raw.performedAt,
      protocol,
      attemptsCm: [raw.a1, raw.a2, raw.a3],
    };
    const parsed = jumpSchema.safeParse(payload);
    if (!parsed.success) {
      applyZodIssues(parsed.error, setError);
      setError("a1", { message: "Au moins un essai valide est requis." });
      return;
    }
    startTransition(async () => {
      const res = await saveJump(payload);
      setResult(res);
      if (res.ok) reset({ performedAt: raw.performedAt, a1: "", a2: "", a3: "" });
    });
  });

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <Segmented
        label="Protocole"
        options={[
          { value: "CMJ", label: "CMJ" },
          { value: "SJ", label: "Squat jump" },
          { value: "DJ", label: "Drop jump" },
        ]}
        value={protocol}
        onChange={setProtocol}
      />

      <TextField
        label="Date et heure"
        type="datetime-local"
        error={errors.performedAt?.message}
        {...register("performedAt")}
      />

      <NumberField label="Essai 1" unit="cm" error={errors.a1?.message} {...register("a1")} />
      <NumberField label="Essai 2" unit="cm" {...register("a2")} />
      <NumberField label="Essai 3" unit="cm" {...register("a3")} />

      <ResultBanner result={result} />
      <SubmitButton pending={pending}>Enregistrer le saut</SubmitButton>
    </form>
  );
}
