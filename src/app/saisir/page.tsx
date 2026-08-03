import Link from "next/link";

import { Card } from "@/components/ui/card";
import { ENTRY_FORMS, isEntryFormKey } from "@/lib/schemas/entry";
import {
  loadAerobicContext,
  loadIsometricContext,
  loadProfile,
} from "@/lib/data/validity-context";
import { serverDb } from "@/lib/supabase/server";
import { isIllnessConditionActive } from "@/lib/rules/validity";
import type { IsoTestType } from "@/lib/types";

import { IsometricForm } from "./forms/isometric-form";
import { AerobicForm } from "./forms/aerobic-form";
import { BodyScanForm, JumpForm } from "./forms/measure-forms";
import { CircumferenceForm } from "./forms/circumference-form";
import { NutritionForm, SessionForm, VitalsForm } from "./forms/daily-forms";

export const dynamic = "force-dynamic";

function today(): string {
  return new Date().toLocaleDateString("en-CA"); // AAAA-MM-JJ en heure locale
}

export default async function SaisirPage({
  searchParams,
}: {
  searchParams: Promise<{ f?: string }>;
}) {
  const { f } = await searchParams;
  const selected = isEntryFormKey(f) ? f : null;
  const day = today();

  if (!selected) {
    const profile = await loadProfile();
    const isoCtx = await loadIsometricContext(day);
    const blocked = isIllnessConditionActive(isoCtx.rhrToday, isoCtx.rhrBaseline);

    return (
      <main className="mx-auto w-full max-w-xl flex-1 px-4 py-8 sm:px-6">
        <header className="mb-6">
          <h1 className="font-display text-2xl tracking-tight">Saisie rapide</h1>
          <p className="mt-1 text-sm text-[var(--text-mute)]">
            Moins de 30 secondes par mesure. <span className="font-data">⌘K</span> ouvre cette
            liste depuis n&apos;importe quel écran.
          </p>
        </header>

        {blocked ? (
          <div className="card card--alert-red mb-5 px-4 py-3">
            <p className="text-sm text-[var(--red)]">
              FC de repos à {isoCtx.rhrToday} bpm contre un baseline de {isoCtx.rhrBaseline}.
              Les tests maximaux sont bloqués aujourd&apos;hui.
            </p>
          </div>
        ) : null}

        {profile.hrMaxIsDefault ? (
          <div className="card card--alert-amber mb-5 px-4 py-3">
            <p className="text-sm text-[var(--amber)]">
              La FC max du profil est encore à sa valeur par défaut. Les zones et la porte
              V_HRMAX sont donc approximatives.
            </p>
          </div>
        ) : null}

        <nav className="space-y-2">
          {ENTRY_FORMS.map((form) => (
            <Link
              key={form.key}
              href={`/saisir?f=${form.key}`}
              className="card flex items-center justify-between px-5 py-4 transition-colors duration-[120ms] hover:bg-[var(--surface-hi)]"
            >
              <span>
                <span className="block text-sm">{form.label}</span>
                <span className="mt-0.5 block text-xs text-[var(--text-faint)]">{form.hint}</span>
              </span>
              <span className="font-data text-xs text-[var(--text-faint)]">→</span>
            </Link>
          ))}
        </nav>
      </main>
    );
  }

  const meta = ENTRY_FORMS.find((form) => form.key === selected)!;

  return (
    <main className="mx-auto w-full max-w-xl flex-1 px-4 py-8 sm:px-6">
      <header className="mb-6">
        <Link
          href="/saisir"
          className="font-data text-xs text-[var(--text-mute)] transition-colors duration-[120ms] hover:text-[var(--text)]"
        >
          ← Saisie rapide
        </Link>
        <h1 className="font-display mt-2 text-2xl tracking-tight">{meta.label}</h1>
      </header>

      <Card className="p-5">
        {await renderForm(selected, day)}
      </Card>
    </main>
  );
}

async function renderForm(key: string, day: string) {
  switch (key) {
    case "isometric": {
      const db = serverDb();
      const [context, { data: setups }] = await Promise.all([
        loadIsometricContext(day),
        db.from("test_setup").select("id, label, test_type").eq("active", true),
      ]);
      return (
        <IsometricForm
          context={context}
          setups={(setups ?? []).map((s) => ({
            id: s.id,
            label: s.label,
            testType: s.test_type as IsoTestType,
          }))}
        />
      );
    }
    case "aerobic": {
      const db = serverDb();
      const [context, { data: scan }] = await Promise.all([
        loadAerobicContext(day),
        db
          .from("body_scan")
          .select("weight_kg")
          .order("measured_at", { ascending: false })
          .limit(1)
          .maybeSingle(),
      ]);
      return <AerobicForm context={context} lastWeightKg={scan?.weight_kg ?? null} />;
    }
    case "body-scan":
      return <BodyScanForm />;
    case "circumference":
      return <CircumferenceForm />;
    case "jump":
      return <JumpForm />;
    case "vitals": {
      const profile = await loadProfile();
      return <VitalsForm rhrBaseline={profile.hrRestBase} />;
    }
    case "nutrition": {
      const { data: scan } = await serverDb()
        .from("body_scan")
        .select("weight_kg")
        .order("measured_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      return <NutritionForm weightKg={scan?.weight_kg ?? null} />;
    }
    case "session":
      return <SessionForm />;
    default:
      return null;
  }
}
