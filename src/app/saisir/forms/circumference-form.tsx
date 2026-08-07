"use client";

import { useMemo, useState, useTransition } from "react";
import { useForm } from "react-hook-form";

import { saveCircumference, type SaveResult } from "@/app/saisir/actions";
import { NumberField, Segmented, TextField } from "@/components/ui/form-controls";
import { GuidedTest } from "@/components/saisir/guided-test";
import { type WizardStep } from "@/components/ui/wizard";
import { protocolFor } from "@/lib/protocols";
import { ResultBanner } from "@/components/ui/result-banner";
import { CIRCUMFERENCE_SITES, circumferenceSchema } from "@/lib/schemas/entry";
import { applyZodIssues, localDateValue, toNumber } from "@/lib/schemas/form-utils";
import { asymmetryPct } from "@/lib/rules/engine";

/**
 * §3.2 — les circonférences complètent le scan de bio-impédance. ZOZO Fit
 * donne les chiffres directement ; ce formulaire ne fait que les capter.
 *
 * L'asymétrie G/D est calculée à la frappe : c'est elle qui porte
 * l'information, comme sur l'écran Force (§6.3). Le repère de 5 % est un seuil
 * d'affichage, pas une règle du §4.2 — aucune alerte n'est levée.
 */
const ASYMMETRY_NOTICE_PCT = 5;

type Group = (typeof CIRCUMFERENCE_SITES)[number]["group"];

type Values = Record<string, string> & { measuredOn: string };

export function CircumferenceForm() {
  const [source, setSource] = useState<"zozo" | "ruban">("zozo");
  const [result, setResult] = useState<SaveResult | null>(null);
  const [pending, startTransition] = useTransition();

  const {
    register,
    handleSubmit,
    watch,
    setError,
    formState: { errors },
  } = useForm<Values>({
    defaultValues: { measuredOn: localDateValue() } as Values,
  });

  const values = watch();

  // Écart entre côtés, recalculé à chaque frappe.
  const asymmetries = useMemo(() => {
    const pairs = new Map<string, { left: number | null; right: number | null }>();
    for (const site of CIRCUMFERENCE_SITES) {
      if (!site.pair) continue;
      const entry = pairs.get(site.pair) ?? { left: null, right: null };
      const value = toNumber(values[site.key]);
      if (site.key.endsWith("_g")) entry.left = value;
      else entry.right = value;
      pairs.set(site.pair, entry);
    }
    const out = new Map<string, number>();
    for (const [pair, { left, right }] of pairs) {
      if (left != null && right != null) out.set(pair, asymmetryPct(left, right));
    }
    return out;
  }, [values]);

  const onSubmit = handleSubmit((raw) => {
    setResult(null);
    const { measuredOn, ...rest } = raw;
    const payload = { measuredOn, source, values: rest };

    const parsed = circumferenceSchema.safeParse(payload);
    if (!parsed.success) {
      applyZodIssues(parsed.error, setError);
      return;
    }

    startTransition(async () => {
      setResult(await saveCircumference(payload));
    });
  });

  /** Un groupe de sites, rendu identiquement en assistant ou à plat. */
  const renderGroup = (group: Group) => {
    const sites = CIRCUMFERENCE_SITES.filter((s) => s.group === group);
    const pairsShown = new Set<string>();

    return sites.map((site) => {
      if (!site.pair) {
        return (
          <NumberField key={site.key} label={site.label} unit="cm" {...register(site.key)} />
        );
      }

      // Les deux côtés d'une paire s'affichent ensemble, avec l'écart.
      if (pairsShown.has(site.pair)) return null;
      pairsShown.add(site.pair);

      const left = sites.find((s) => s.pair === site.pair && s.key.endsWith("_g"))!;
      const right = sites.find((s) => s.pair === site.pair && s.key.endsWith("_d"))!;
      const delta = asymmetries.get(site.pair);
      const notable = delta != null && delta > ASYMMETRY_NOTICE_PCT;

      return (
        <div key={site.pair} className="space-y-1.5">
          <div className="grid grid-cols-2 gap-4">
            <NumberField label={left.label} unit="cm" {...register(left.key)} />
            <NumberField label={right.label} unit="cm" {...register(right.key)} />
          </div>
          {delta != null ? (
            <p
              className={`font-data text-xs ${
                notable ? "text-[var(--amber)]" : "text-[var(--text-faint)]"
              }`}
            >
              écart G/D {delta.toFixed(1).replace(".", ",")} %
              {notable ? " — à croiser avec la masse segmentaire" : ""}
            </p>
          ) : null}
        </div>
      );
    });
  };

  const steps: WizardStep[] = [
    {
      id: "seance",
      label: "La séance",
      hint: "D'où viennent les chiffres, et de quand.",
      content: (
        <>
          <Segmented
            label="Source"
            options={[
              { value: "zozo", label: "ZOZO Fit" },
              { value: "ruban", label: "Ruban" },
            ]}
            value={source}
            onChange={setSource}
          />
          <TextField
            label="Date"
            type="date"
            error={errors.measuredOn?.message}
            {...register("measuredOn")}
          />
        </>
      ),
      validate: () => (values.measuredOn ? null : "Il faut une date."),
    },
    {
      id: "tronc",
      label: "Tronc",
      hint: "Cou, épaules, poitrine, taille, hanches.",
      content: <>{renderGroup("Tronc")}</>,
    },
    {
      id: "bras",
      label: "Bras",
      hint: "L'écart gauche/droite s'affiche à la frappe.",
      content: <>{renderGroup("Bras")}</>,
    },
    {
      id: "jambes",
      label: "Jambes",
      hint: "Même chose : l'asymétrie se lit contre la masse segmentaire.",
      content: <>{renderGroup("Jambes")}</>,
    },
  ];

  return (
    <div className="space-y-5">
      <GuidedTest
        protocol={protocolFor("circumference")!}
        inputSteps={steps}
        onSubmit={() => void onSubmit()}
        submitLabel="Enregistrer les circonférences"
        pending={pending}
        footer={<ResultBanner result={result} />}
      />

      <p className="text-xs leading-relaxed text-[var(--text-faint)]">
        Les champs laissés vides ne sont pas enregistrés — une étape sautée ne coûte rien.
        Un écart G/D n&apos;est pas une alerte : il se lit contre la masse musculaire
        segmentaire avant d&apos;en conclure quoi que ce soit.
      </p>
    </div>
  );
}
