"use client";

import { useMemo, useState, useTransition } from "react";
import { useForm } from "react-hook-form";

import { saveAerobic, type SaveResult } from "@/app/saisir/actions";
import { NumberField, Segmented, TextField, SubmitButton } from "@/components/ui/form-controls";
import { ResultBanner } from "@/components/ui/result-banner";
import { aerobicSchema } from "@/lib/schemas/entry";
import {
  applyServerFieldErrors,
  applyZodIssues,
  localDateTimeValue,
  toNumber,
} from "@/lib/schemas/form-utils";
import {
  THRESHOLDS,
  preventiveBlockForMaxTest,
  validateAerobicTest,
  type AerobicValidityContext,
} from "@/lib/rules/validity";
import type { AerobicProtocol } from "@/lib/types";

const PROTOCOLS = [
  { value: "leger20m", label: "Léger 20 m" },
  { value: "30-15ift", label: "30-15 IFT" },
  { value: "cpet", label: "CPET" },
  { value: "field", label: "Terrain" },
] as const satisfies readonly { value: AerobicProtocol; label: string }[];

interface FormValues {
  performedAt: string;
  bodyweightKg: string;
  stageReached: string;
  vo2maxRel: string;
  vo2maxAbsMeasured: string;
  viftKmh: string;
  hrMaxObserved: string;
  rqMax: string;
  tempC: string;
  surface: string;
  notes: string;
}

export function AerobicForm({
  context,
  lastWeightKg,
}: {
  context: AerobicValidityContext;
  lastWeightKg: number | null;
}) {
  const [protocol, setProtocol] = useState<AerobicProtocol>("leger20m");
  const [result, setResult] = useState<SaveResult | null>(null);
  const [overridden, setOverridden] = useState(false);
  const [pending, startTransition] = useTransition();

  const {
    register,
    handleSubmit,
    watch,
    setError,
    formState: { errors },
  } = useForm<FormValues>({
    defaultValues: {
      performedAt: localDateTimeValue(),
      bodyweightKg: lastWeightKg?.toString() ?? "",
      stageReached: "",
      vo2maxRel: "",
      vo2maxAbsMeasured: "",
      viftKmh: "",
      hrMaxObserved: "",
      rqMax: "",
      tempC: "",
      surface: "",
      notes: "",
    },
  });

  const values = watch();
  const block = preventiveBlockForMaxTest(context.rhrToday, context.rhrBaseline);

  const liveFlags = useMemo(() => {
    const { flags } = validateAerobicTest(
      {
        id: "live",
        performedAt: values.performedAt || new Date().toISOString(),
        protocol,
        bodyweightKg: toNumber(values.bodyweightKg) ?? 0,
        stageReached: toNumber(values.stageReached),
        vo2maxRel: toNumber(values.vo2maxRel),
        vo2maxAbs: null,
        vo2maxAbsMeasured: toNumber(values.vo2maxAbsMeasured),
        viftKmh: toNumber(values.viftKmh),
        hrMaxObserved: toNumber(values.hrMaxObserved),
        rqMax: toNumber(values.rqMax),
      },
      context,
    );
    return new Map(flags.map((f) => [f.id, f]));
  }, [values, protocol, context]);

  // Aperçu de la décomposition : le poids saisi déplace le ratio à lui seul.
  const preview = useMemo(() => {
    const rel = toNumber(values.vo2maxRel);
    const weight = toNumber(values.bodyweightKg);
    const measured = toNumber(values.vo2maxAbsMeasured);
    if (measured != null) return measured;
    if (rel == null || weight == null) return null;
    return Math.round(rel * weight);
  }, [values.vo2maxRel, values.bodyweightKg, values.vo2maxAbsMeasured]);

  const onSubmit = handleSubmit((raw) => {
    setResult(null);
    const payload = {
      performedAt: raw.performedAt,
      protocol,
      bodyweightKg: raw.bodyweightKg,
      stageReached: raw.stageReached,
      vo2maxRel: raw.vo2maxRel,
      vo2maxAbsMeasured: raw.vo2maxAbsMeasured,
      viftKmh: raw.viftKmh,
      hrMaxObserved: raw.hrMaxObserved,
      rqMax: raw.rqMax,
      tempC: raw.tempC,
      surface: raw.surface || null,
      notes: raw.notes || null,
    };

    const parsed = aerobicSchema.safeParse(payload);
    if (!parsed.success) {
      applyZodIssues(parsed.error, setError);
      return;
    }

    startTransition(async () => {
      const res = await saveAerobic(payload);
      setResult(res);
      applyServerFieldErrors(res.fieldErrors, setError);
    });
  });

  if (block.blocked && !overridden) {
    return (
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
    );
  }

  const hrGate = liveFlags.get("V_HRMAX");

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <Segmented label="Protocole" options={PROTOCOLS} value={protocol} onChange={setProtocol} />

      <TextField
        label="Date et heure"
        type="datetime-local"
        error={errors.performedAt?.message}
        {...register("performedAt")}
      />

      <div className="grid grid-cols-2 gap-4">
        <NumberField
          label="Poids"
          unit="kg"
          error={errors.bodyweightKg?.message}
          {...register("bodyweightKg")}
        />
        <NumberField
          label="Palier atteint"
          error={errors.stageReached?.message}
          {...register("stageReached")}
        />
      </div>

      <NumberField
        label="VO₂max relatif"
        unit="mL/kg/min"
        placeholder="38.5"
        error={errors.vo2maxRel?.message}
        {...register("vo2maxRel")}
      />

      <NumberField
        label="VO₂max absolu mesuré"
        unit="mL/min"
        hint="À remplir seulement si le labo l'a mesuré directement (CPET). Sinon calculé."
        error={errors.vo2maxAbsMeasured?.message}
        {...register("vo2maxAbsMeasured")}
      />

      {preview != null ? (
        <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-hi)] px-4 py-3">
          <p className="text-xs text-[var(--text-mute)]">
            Absolu retenu :{" "}
            <span className="font-data text-[var(--text)]">{preview} mL/min</span>
          </p>
          <p className="mt-1 text-xs text-[var(--text-faint)]">
            Relatif et absolu sont toujours affichés côte à côte : un changement de poids
            déplace le ratio sans qu&apos;aucune adaptation n&apos;ait eu lieu.
          </p>
        </div>
      ) : null}

      <div className="grid grid-cols-2 gap-4">
        <NumberField
          label="FC max atteinte"
          unit="bpm"
          hint={
            context.profileHrMax == null
              ? undefined
              : `Sous ${Math.ceil(THRESHOLDS.HRMAX_MIN_FRACTION * context.profileHrMax)} bpm, effort sous-maximal.`
          }
          error={errors.hrMaxObserved?.message}
          gate={
            hrGate
              ? { status: "fail", code: "V_HRMAX", message: hrGate.message }
              : values.hrMaxObserved !== ""
                ? { status: "ok", code: "V_HRMAX" }
                : { status: "idle" }
          }
          {...register("hrMaxObserved")}
        />
        <NumberField label="VIFT" unit="km/h" error={errors.viftKmh?.message} {...register("viftKmh")} />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <NumberField label="QR max" error={errors.rqMax?.message} {...register("rqMax")} />
        <NumberField label="Température" unit="°C" error={errors.tempC?.message} {...register("tempC")} />
      </div>

      <TextField label="Surface" placeholder="Gymnase, piste…" {...register("surface")} />

      <ResultBanner result={result} />
      <SubmitButton pending={pending}>Enregistrer le test</SubmitButton>
    </form>
  );
}
