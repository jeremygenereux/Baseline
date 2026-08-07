"use client";

import { useMemo, useState, useTransition } from "react";
import { useForm } from "react-hook-form";

import { saveRecovery, type SaveResult } from "@/app/saisir/actions";
import { NumberField, TextField, SubmitButton } from "@/components/ui/form-controls";
import { ResultBanner } from "@/components/ui/result-banner";
import { recoverySchema } from "@/lib/schemas/entry";
import { applyZodIssues, localDateValue, toNumber } from "@/lib/schemas/form-utils";
import {
  RECOVERY_PROTOCOL,
  evaluateRecovery,
  type RecoveryFinding,
} from "@/lib/rules/recovery";

/**
 * §6.6 appliqué à la récupération : le protocole s'évalue **pendant** la
 * saisie, comme les portes de validité d'un test isométrique. Voir « sauna
 * 2 h après la séance » pendant qu'on tape vaut mieux que le lire le lendemain
 * sur l'écran Aujourd'hui.
 */

interface Values {
  performedOn: string;
  saunaAt: string;
  saunaMin: string;
  saunaTempC: string;
  saunaRounds: string;
  spaAt: string;
  spaMin: string;
  spaTempC: string;
  pbmAt: string;
  pbmMin: string;
  pbmTarget: string;
  pbmDistanceCm: string;
  hypervoltAt: string;
  hypervoltMin: string;
  mobilityMin: string;
  notes: string;
}

const TONE: Record<RecoveryFinding["severity"], string> = {
  red: "text-[var(--red)]",
  amber: "text-[var(--amber)]",
  info: "text-[var(--text-mute)]",
  ok: "text-[var(--primary)]",
};

export function RecoveryForm({
  lastResistanceEndAt,
  habitualBedtime,
}: {
  lastResistanceEndAt: string | null;
  habitualBedtime: string | null;
}) {
  const [result, setResult] = useState<SaveResult | null>(null);
  const [pending, startTransition] = useTransition();

  const {
    register,
    handleSubmit,
    watch,
    setError,
    formState: { errors },
  } = useForm<Values>({
    defaultValues: { performedOn: localDateValue() } as Values,
  });

  const values = watch();

  // Les mêmes fonctions que le serveur, exécutées à la frappe.
  const findings = useMemo(() => {
    const day = values.performedOn || localDateValue();
    const at = (clock: string | undefined) => {
      if (!clock || !/^\d{2}:\d{2}$/.test(clock)) return null;
      const d = new Date(`${day}T${clock}:00`);
      return Number.isNaN(d.getTime()) ? null : d.toISOString();
    };
    return evaluateRecovery(
      {
        saunaAt: at(values.saunaAt),
        saunaMin: toNumber(values.saunaMin),
        saunaTempC: toNumber(values.saunaTempC),
        spaAt: at(values.spaAt),
        spaMin: toNumber(values.spaMin),
        spaTempC: toNumber(values.spaTempC),
        pbmAt: at(values.pbmAt),
        pbmMin: toNumber(values.pbmMin),
        hypervoltAt: at(values.hypervoltAt),
        hypervoltMin: toNumber(values.hypervoltMin),
        mobilityMin: toNumber(values.mobilityMin),
      },
      { lastResistanceEndAt, habitualBedtime },
    );
  }, [values, lastResistanceEndAt, habitualBedtime]);

  const onSubmit = handleSubmit((raw) => {
    setResult(null);
    const parsed = recoverySchema.safeParse({
      ...raw,
      pbmTarget: raw.pbmTarget || null,
      notes: raw.notes || null,
    });
    if (!parsed.success) {
      applyZodIssues(parsed.error, setError);
      return;
    }
    startTransition(async () => {
      setResult(
        await saveRecovery({ ...raw, pbmTarget: raw.pbmTarget || null, notes: raw.notes || null }),
      );
    });
  });

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <TextField
        label="Date"
        type="date"
        error={errors.performedOn?.message}
        {...register("performedOn")}
      />

      {lastResistanceEndAt ? (
        <p className="text-xs text-[var(--text-faint)]">
          Dernière séance de résistance terminée à{" "}
          <span className="font-data text-[var(--text-mute)]">
            {new Date(lastResistanceEndAt).toLocaleTimeString("en-CA", {
              hour: "2-digit",
              minute: "2-digit",
              hour12: false,
            })}
          </span>
          .
        </p>
      ) : null}

      <fieldset className="space-y-4">
        <legend className="font-data text-xs tracking-[0.16em] text-[var(--text-faint)]">
          LUMIÈRE ROUGE
        </legend>
        <div className="grid grid-cols-2 gap-4">
          <TextField label="Heure" type="time" {...register("pbmAt")} />
          <NumberField label="Durée" unit="min" {...register("pbmMin")} />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <TextField label="Cible" placeholder="genoux, corps entier…" {...register("pbmTarget")} />
          <NumberField label="Distance" unit="cm" {...register("pbmDistanceCm")} />
        </div>
      </fieldset>

      <fieldset className="space-y-4 border-t border-[var(--border)] pt-5">
        <legend className="font-data text-xs tracking-[0.16em] text-[var(--text-faint)]">
          SPA
        </legend>
        <div className="grid grid-cols-2 gap-4">
          <TextField label="Heure" type="time" {...register("spaAt")} />
          <NumberField
            label="Durée"
            unit="min"
            hint={`Cible ${RECOVERY_PROTOCOL.SPA_MIN_MINUTES}-${RECOVERY_PROTOCOL.SPA_MAX_MINUTES} min`}
            error={errors.spaMin?.message}
            {...register("spaMin")}
          />
        </div>
        <NumberField
          label="Température"
          unit="°C"
          hint={`Cible ${RECOVERY_PROTOCOL.SPA_TARGET_TEMP_C} °C, seuil d'efficacité ${RECOVERY_PROTOCOL.SPA_MIN_TEMP_C} °C`}
          {...register("spaTempC")}
        />
      </fieldset>

      <fieldset className="space-y-4 border-t border-[var(--border)] pt-5">
        <legend className="font-data text-xs tracking-[0.16em] text-[var(--text-faint)]">
          SAUNA
        </legend>
        <div className="grid grid-cols-2 gap-4">
          <TextField label="Heure" type="time" {...register("saunaAt")} />
          <NumberField label="Durée" unit="min" {...register("saunaMin")} />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <NumberField label="Température" unit="°C" {...register("saunaTempC")} />
          <NumberField label="Passages" {...register("saunaRounds")} />
        </div>
      </fieldset>

      <fieldset className="space-y-4 border-t border-[var(--border)] pt-5">
        <legend className="font-data text-xs tracking-[0.16em] text-[var(--text-faint)]">
          PERCUSSION ET MOBILITÉ
        </legend>
        <div className="grid grid-cols-2 gap-4">
          <TextField label="Heure Hypervolt" type="time" {...register("hypervoltAt")} />
          <NumberField label="Durée" unit="min" {...register("hypervoltMin")} />
        </div>
        <NumberField label="Mobilité" unit="min" {...register("mobilityMin")} />
      </fieldset>

      <TextField label="Notes" placeholder="Optionnel" {...register("notes")} />

      {/* Le protocole, évalué en direct */}
      {findings.length > 0 ? (
        <div className="space-y-2 rounded-lg border border-[var(--border)] bg-[var(--surface-hi)] p-4">
          <p className="font-data text-[10px] tracking-[0.14em] text-[var(--text-mute)]">
            PROTOCOLE
          </p>
          {findings.map((f) => (
            <div key={f.id} className="flex gap-2 text-xs">
              <span className={`shrink-0 ${TONE[f.severity]}`}>
                {f.severity === "ok" ? "✓" : "•"}
              </span>
              <span>
                <span className={TONE[f.severity]}>{f.title}</span>{" "}
                <span className="text-[var(--text-faint)]">{f.detail}</span>
              </span>
            </div>
          ))}
        </div>
      ) : null}

      <ResultBanner result={result} />
      <SubmitButton pending={pending}>Enregistrer la récupération</SubmitButton>

      <p className="text-xs leading-relaxed text-[var(--text-faint)]">
        L&apos;ordre visé : lumière rouge, puis spa au moins{" "}
        {RECOVERY_PROTOCOL.PBM_BEFORE_SPA_MIN_MINUTES} min après, {RECOVERY_PROTOCOL.SPA_BEFORE_BED_MIN_H} à{" "}
        {RECOVERY_PROTOCOL.SPA_BEFORE_BED_MAX_H} h avant le coucher. Le sauna se décale à
        ≥ {RECOVERY_PROTOCOL.SAUNA_CONFLICT_WINDOW_H}-{RECOVERY_PROTOCOL.SAUNA_SAFE_DELAY_H} h
        après une séance de résistance.
      </p>
    </form>
  );
}
