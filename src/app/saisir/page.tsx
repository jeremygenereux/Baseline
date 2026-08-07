import Link from "next/link";

import { Card } from "@/components/ui/card";
import { ENTRY_FORMS, isEntryFormKey } from "@/lib/schemas/entry";
import { monthlyProtocols } from "@/lib/protocols";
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
import { BloodPressureForm } from "@/app/saisir/forms/blood-pressure-form";
import { WellbeingForm } from "@/app/saisir/forms/wellbeing-form";
import { CircumferenceForm } from "./forms/circumference-form";
import { RecoveryForm } from "./forms/recovery-form";
import { BloodForm } from "./forms/blood-form";
import { NutritionForm, SessionForm, VitalsForm } from "./forms/daily-forms";

export const dynamic = "force-dynamic";

function today(): string {
  return new Date().toLocaleDateString("en-CA"); // AAAA-MM-JJ en heure locale
}

export default async function SaisirPage({
  searchParams,
}: {
  searchParams: Promise<{ f?: string; bilan?: string }>;
}) {
  const { f, bilan } = await searchParams;
  const selected = isEntryFormKey(f) ? f : null;
  // Le formulaire est le même, seul l'enchaînement change : venu du bilan, il
  // sait d'où l'on vient et où aller ensuite.
  const inBilan = bilan === "1";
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

        {/* Le bilan mensuel avant les tests isolés : c'est l'enchaînement qui
            garantit l'ordre, et l'ordre fait partie du protocole. */}
        <Link
          href="/saisir/bilan"
          className="card card--interactive mb-5 flex items-center justify-between px-5 py-4"
          style={{ borderColor: "var(--primary-dim)" }}
        >
          <span>
            <span className="text-sm">Bilan mensuel</span>
            <span className="ml-3 text-xs text-[var(--text-faint)]">
              Les quatre tests guidés, dans l&apos;ordre
            </span>
          </span>
          <span className="font-data text-xs text-[var(--primary)]">→</span>
        </Link>

        <nav className="space-y-2" aria-label="Mesures à saisir">
        {ENTRY_FORMS.filter((f) => f.group === "mesure").map((form) => (
          <Link
            key={form.key}
            href={`/saisir?f=${form.key}`}
            className="card card--interactive flex items-center justify-between px-5 py-4"
          >
            <span>
              <span className="text-sm">{form.label}</span>
              <span className="ml-3 text-xs text-[var(--text-faint)]">{form.hint}</span>
            </span>
            <span className="font-data text-xs text-[var(--text-faint)]">→</span>
          </Link>
        ))}
      </nav>

      {/* Ce que l'import couvre désormais. Ces formulaires écrivent dans les
          tables de saisie, qui PRIMENT sur les données importées : ils servent à
          contredire un appareil, pas à tenir un journal quotidien. */}
      <details className="mt-6">
        <summary className="cursor-pointer text-sm text-[var(--text-mute)]">
          Corriger une valeur importée
        </summary>
        <p className="mt-2 text-xs leading-relaxed text-[var(--text-faint)]">
          Apple Santé et Withings remplissent déjà ces mesures. Ce que tu saisis ici les
          remplace — c&apos;est fait pour contredire un appareil qui se trompe, pas pour
          doubler un journal que tu tiens déjà ailleurs.
        </p>
        <nav className="mt-3 space-y-2" aria-label="Corrections">
          {ENTRY_FORMS.filter((f) => f.group === "correction").map((form) => (
            <Link
              key={form.key}
              href={`/saisir?f=${form.key}`}
              className="card card--interactive flex items-center justify-between px-5 py-4"
            >
              <span>
                <span className="text-sm">{form.label}</span>
                <span className="ml-3 text-xs text-[var(--text-faint)]">{form.hint}</span>
              </span>
              <span className="font-data text-xs text-[var(--text-faint)]">→</span>
            </Link>
          ))}
        </nav>
      </details>
      </main>
    );
  }

  const meta = ENTRY_FORMS.find((form) => form.key === selected)!;

  return (
    <main className="mx-auto w-full max-w-xl flex-1 px-4 py-8 sm:px-6">
      <header className="mb-6">
        <Link
          href={inBilan ? "/saisir/bilan" : "/saisir"}
          className="font-data text-xs text-[var(--text-mute)] transition-colors duration-[120ms] hover:text-[var(--text)]"
        >
          ← {inBilan ? "Bilan mensuel" : "Saisie rapide"}
        </Link>
        <h1 className="font-display mt-2 text-2xl tracking-tight">{meta.label}</h1>
      </header>

      <Card className="p-5">
        {await renderForm(selected, day)}
      </Card>

      {/* Sautable : un bilan à moitié fait vaut mieux qu'un bilan reporté. */}
      {inBilan ? <SkipLink current={selected} /> : null}
    </main>
  );
}

function SkipLink({ current }: { current: string }) {
  const order = monthlyProtocols().map((p) => p.key);
  const next = order[order.indexOf(current) + 1] ?? null;

  return (
    <p className="mt-4 text-center">
      <Link
        href={next ? `/saisir?f=${next}&bilan=1` : "/saisir/bilan"}
        className="font-data text-xs text-[var(--text-faint)] transition-colors duration-[120ms] hover:text-[var(--text)]"
      >
        {next ? "Passer ce test →" : "Terminer le bilan →"}
      </Link>
    </p>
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
    case "blood-pressure":
      return <BloodPressureForm />;
    case "wellbeing":
      return <WellbeingForm />;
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
    case "recovery": {
      const db = serverDb();
      const [{ data: profile }, { data: sessions }] = await Promise.all([
        db
          .from("athlete_profile")
          .select("habitual_bedtime")
          .order("created_at", { ascending: true })
          .limit(1)
          .maybeSingle(),
        db
          .from("training_session")
          .select("performed_at, duration_min")
          .eq("modality", "resistance")
          .gte("performed_at", `${day}T00:00:00`)
          .lte("performed_at", `${day}T23:59:59.999`)
          .order("performed_at", { ascending: false })
          .limit(1),
      ]);

      const last = sessions?.[0];
      const lastResistanceEndAt = last
        ? new Date(
            Date.parse(last.performed_at) + (last.duration_min ?? 0) * 60_000,
          ).toISOString()
        : null;

      return (
        <RecoveryForm
          lastResistanceEndAt={lastResistanceEndAt}
          habitualBedtime={profile?.habitual_bedtime ?? null}
        />
      );
    }
    case "blood":
    case "cpet": {
      const panelKind = key === "cpet" ? "cpet" : "blood";
      const { data } = await serverDb()
        .from("marker")
        .select("code, label, category, unit, ref_low, ref_high")
        .eq("panel_kind", panelKind)
        .order("sort_order", { ascending: true });
      return (
        <BloodForm
          kind={panelKind}
          catalog={(data ?? []).map((b) => ({
            code: b.code,
            label: b.label,
            category: b.category,
            unit: b.unit,
            refLow: b.ref_low == null ? null : Number(b.ref_low),
            refHigh: b.ref_high == null ? null : Number(b.ref_high),
          }))}
        />
      );
    }
    default:
      return null;
  }
}
