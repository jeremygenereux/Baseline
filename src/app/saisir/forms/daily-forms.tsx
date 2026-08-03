"use client";

import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";

import {
  saveNutrition,
  saveSession,
  saveVitals,
  type SaveResult,
} from "@/app/saisir/actions";
import {
  NumberField,
  Segmented,
  TextField,
  Toggle,
  SubmitButton,
} from "@/components/ui/form-controls";
import { ResultBanner } from "@/components/ui/result-banner";
import { nutritionSchema, sessionSchema, vitalsSchema } from "@/lib/schemas/entry";
import {
  applyServerFieldErrors,
  applyZodIssues,
  localDateTimeValue,
  localDateValue,
  toNumber,
} from "@/lib/schemas/form-utils";
import { THRESHOLDS } from "@/lib/rules/validity";

// ─────────────────────────────────────────────────────────────
// Vitaux — c'est cette saisie qui arme le blocage préventif (§5.3)
// ─────────────────────────────────────────────────────────────

interface VitalsValues {
  measuredOn: string;
  hrvRmssd: string;
  rhr: string;
  recoveryPct: string;
  sleepScore: string;
  sleepTotalMin: string;
  deepSleepMin: string;
  steps: string;
  bpSystolic: string;
  bpDiastolic: string;
}

export function VitalsForm({ rhrBaseline }: { rhrBaseline: number | null }) {
  const [illness, setIllness] = useState(false);
  const [result, setResult] = useState<SaveResult | null>(null);
  const [pending, startTransition] = useTransition();

  const {
    register,
    handleSubmit,
    watch,
    setError,
    formState: { errors },
  } = useForm<VitalsValues>({
    defaultValues: { measuredOn: localDateValue() } as VitalsValues,
  });

  const rhr = toNumber(watch("rhr"));
  const elevated =
    rhr != null && rhrBaseline != null && rhr > rhrBaseline + THRESHOLDS.ILLNESS_RHR_DELTA;

  const onSubmit = handleSubmit((raw) => {
    setResult(null);
    const payload = { ...raw, illness };
    const parsed = vitalsSchema.safeParse(payload);
    if (!parsed.success) {
      applyZodIssues(parsed.error, setError);
      return;
    }
    startTransition(async () => {
      const res = await saveVitals(payload);
      setResult(res);
      applyServerFieldErrors(res.fieldErrors, setError);
    });
  });

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <TextField
        label="Date"
        type="date"
        error={errors.measuredOn?.message}
        {...register("measuredOn")}
      />

      <div className="grid grid-cols-2 gap-4">
        <NumberField
          label="VFC (RMSSD)"
          unit="ms"
          error={errors.hrvRmssd?.message}
          {...register("hrvRmssd")}
        />
        <NumberField
          label="FC repos"
          unit="bpm"
          hint={rhrBaseline == null ? undefined : `Baseline : ${rhrBaseline} bpm`}
          error={errors.rhr?.message}
          gate={
            elevated
              ? {
                  status: "fail",
                  code: "RHR_ELEVATED",
                  message: `Au-dessus de baseline + ${THRESHOLDS.ILLNESS_RHR_DELTA}. Les tests max seront bloqués aujourd'hui.`,
                }
              : { status: "idle" }
          }
          {...register("rhr")}
        />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <NumberField label="Récupération" unit="%" error={errors.recoveryPct?.message} {...register("recoveryPct")} />
        <NumberField label="Score de sommeil" error={errors.sleepScore?.message} {...register("sleepScore")} />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <NumberField label="Sommeil total" unit="min" error={errors.sleepTotalMin?.message} {...register("sleepTotalMin")} />
        <NumberField label="Sommeil profond" unit="min" error={errors.deepSleepMin?.message} {...register("deepSleepMin")} />
      </div>

      <NumberField label="Pas" error={errors.steps?.message} {...register("steps")} />

      <div className="grid grid-cols-2 gap-4">
        <NumberField label="Systolique" unit="mmHg" error={errors.bpSystolic?.message} {...register("bpSystolic")} />
        <NumberField label="Diastolique" unit="mmHg" error={errors.bpDiastolic?.message} {...register("bpDiastolic")} />
      </div>

      <Toggle
        label="Maladie ce jour-là"
        checked={illness}
        onChange={setIllness}
        hint="Sert à distinguer un rebond post-infection d'une supercompensation."
      />

      <ResultBanner result={result} />
      <SubmitButton pending={pending}>Enregistrer les vitaux</SubmitButton>
    </form>
  );
}

// ─────────────────────────────────────────────────────────────
// Nutrition
// ─────────────────────────────────────────────────────────────

interface NutritionValues {
  measuredOn: string;
  kcal: string;
  proteinG: string;
  carbsG: string;
  fatG: string;
}

export function NutritionForm({ weightKg }: { weightKg: number | null }) {
  const [result, setResult] = useState<SaveResult | null>(null);
  const [pending, startTransition] = useTransition();

  const {
    register,
    handleSubmit,
    watch,
    setError,
    formState: { errors },
  } = useForm<NutritionValues>({
    defaultValues: { measuredOn: localDateValue() } as NutritionValues,
  });

  const protein = toNumber(watch("proteinG"));
  const perKg = protein != null && weightKg ? protein / weightKg : null;

  const onSubmit = handleSubmit((raw) => {
    setResult(null);
    const parsed = nutritionSchema.safeParse(raw);
    if (!parsed.success) {
      applyZodIssues(parsed.error, setError);
      return;
    }
    startTransition(async () => {
      const res = await saveNutrition(raw);
      setResult(res);
      applyServerFieldErrors(res.fieldErrors, setError);
    });
  });

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <TextField label="Date" type="date" error={errors.measuredOn?.message} {...register("measuredOn")} />
      <NumberField label="Calories" unit="kcal" error={errors.kcal?.message} {...register("kcal")} />
      <NumberField
        label="Protéines"
        unit="g"
        hint={
          perKg == null
            ? undefined
            : `${perKg.toFixed(2).replace(".", ",")} g/kg — plateau des bénéfices à ~1,62 g/kg`
        }
        error={errors.proteinG?.message}
        gate={
          perKg == null
            ? { status: "idle" }
            : perKg < 1.6
              ? { status: "fail", code: "PROTEIN_LOW" }
              : { status: "ok", code: "PROTEIN_LOW" }
        }
        {...register("proteinG")}
      />
      <div className="grid grid-cols-2 gap-4">
        <NumberField label="Glucides" unit="g" error={errors.carbsG?.message} {...register("carbsG")} />
        <NumberField label="Lipides" unit="g" error={errors.fatG?.message} {...register("fatG")} />
      </div>

      <ResultBanner result={result} />
      <SubmitButton pending={pending}>Enregistrer la nutrition</SubmitButton>
    </form>
  );
}

// ─────────────────────────────────────────────────────────────
// Séance
// ─────────────────────────────────────────────────────────────

const MODALITIES = [
  { value: "resistance", label: "Résistance" },
  { value: "z2", label: "Z2" },
  { value: "hiit", label: "HIIT" },
  { value: "power", label: "Puissance" },
  { value: "swim", label: "Natation" },
  { value: "walk", label: "Marche" },
  { value: "mobility", label: "Mobilité" },
  { value: "sauna", label: "Sauna" },
] as const;

const SPLITS = [
  { value: "upper", label: "Haut" },
  { value: "lower", label: "Bas" },
  { value: "arms_delts", label: "Bras/deltos" },
  { value: "full_body", label: "Full body" },
] as const;

const LOCATIONS = [
  { value: "home_gym", label: "Maison" },
  { value: "world_gym", label: "World Gym" },
  { value: "aqua_complexe", label: "Aqua complexe" },
] as const;

type Modality = (typeof MODALITIES)[number]["value"];
type Split = (typeof SPLITS)[number]["value"];
type Location = (typeof LOCATIONS)[number]["value"];

interface SessionValues {
  performedAt: string;
  durationMin: string;
  rirTarget: string;
  rpe: string;
  volumeLoad: string;
  notes: string;
}

export function SessionForm() {
  const [modality, setModality] = useState<Modality>("resistance");
  const [split, setSplit] = useState<Split | null>(null);
  const [location, setLocation] = useState<Location | null>(null);
  const [result, setResult] = useState<SaveResult | null>(null);
  const [pending, startTransition] = useTransition();

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<SessionValues>({
    defaultValues: { performedAt: localDateTimeValue() } as SessionValues,
  });

  const onSubmit = handleSubmit((raw) => {
    setResult(null);
    const payload = {
      ...raw,
      modality,
      split,
      location,
      notes: raw.notes || null,
    };
    const parsed = sessionSchema.safeParse(payload);
    if (!parsed.success) {
      applyZodIssues(parsed.error, setError);
      return;
    }
    startTransition(async () => {
      const res = await saveSession(payload);
      setResult(res);
      applyServerFieldErrors(res.fieldErrors, setError);
    });
  });

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <Segmented label="Modalité" options={MODALITIES} value={modality} onChange={setModality} />

      {modality === "resistance" ? (
        <Segmented
          label="Split"
          options={SPLITS}
          value={split ?? "full_body"}
          onChange={setSplit}
        />
      ) : null}

      <TextField
        label="Date et heure"
        type="datetime-local"
        error={errors.performedAt?.message}
        {...register("performedAt")}
      />

      <div className="grid grid-cols-2 gap-4">
        <NumberField label="Durée" unit="min" error={errors.durationMin?.message} {...register("durationMin")} />
        <NumberField label="RPE" error={errors.rpe?.message} {...register("rpe")} />
      </div>

      {modality === "resistance" ? (
        <div className="grid grid-cols-2 gap-4">
          <NumberField label="RIR cible" error={errors.rirTarget?.message} {...register("rirTarget")} />
          <NumberField label="Volume-charge" unit="kg" error={errors.volumeLoad?.message} {...register("volumeLoad")} />
        </div>
      ) : null}

      <Segmented
        label="Lieu"
        options={LOCATIONS}
        value={location ?? "home_gym"}
        onChange={setLocation}
      />

      <TextField label="Notes" placeholder="Optionnel" {...register("notes")} />

      <ResultBanner result={result} />
      <SubmitButton pending={pending}>Enregistrer la séance</SubmitButton>
    </form>
  );
}
