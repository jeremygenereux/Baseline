"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import { saveUnits, type ActionResult } from "@/app/profil/actions";
import { Segmented } from "@/components/ui/form-controls";
import { ACTIVITY_FACTORS, type ActivityLevel } from "@/lib/rules/suggestions";
import {
  IMPERIAL,
  METRIC,
  formatHeight,
  formatMass,
  formatTemp,
  type UnitPreferences,
} from "@/lib/units";

/**
 * Préférences d'unités.
 *
 * Changer une unité ne touche à aucune donnée : tout est stocké en SI et
 * converti à l'affichage. Une valeur saisie hier reste comparable à celle de
 * demain, quel que soit le réglage entre les deux.
 */
export function UnitsForm({
  units,
  activityLevel,
  sampleWeightKg,
  sampleHeightCm,
}: {
  units: UnitPreferences;
  activityLevel: ActivityLevel;
  sampleWeightKg: number | null;
  sampleHeightCm: number | null;
}) {
  const router = useRouter();
  const [prefs, setPrefs] = useState<UnitPreferences>(units);
  const [activity, setActivity] = useState<ActivityLevel>(activityLevel);
  const [result, setResult] = useState<ActionResult | null>(null);
  const [pending, startTransition] = useTransition();

  function set<K extends keyof UnitPreferences>(key: K, value: UnitPreferences[K]) {
    setPrefs((p) => ({ ...p, [key]: value }));
  }

  function applyPreset(preset: UnitPreferences) {
    setPrefs(preset);
  }

  function save() {
    setResult(null);
    startTransition(async () => {
      const res = await saveUnits({ ...prefs, activityLevel: activity });
      setResult(res);
      if (res.ok) router.refresh();
    });
  }

  const dirty =
    JSON.stringify(prefs) !== JSON.stringify(units) || activity !== activityLevel;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => applyPreset(METRIC)}
          className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs text-[var(--text-mute)] transition-colors duration-[120ms] hover:border-[var(--border-hi)] hover:text-[var(--text)]"
        >
          Tout métrique
        </button>
        <button
          type="button"
          onClick={() => applyPreset(IMPERIAL)}
          className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs text-[var(--text-mute)] transition-colors duration-[120ms] hover:border-[var(--border-hi)] hover:text-[var(--text)]"
        >
          Tout impérial
        </button>
      </div>

      <Segmented
        label="Masse"
        options={[
          { value: "kg", label: "kilogrammes" },
          { value: "lb", label: "livres" },
        ]}
        value={prefs.mass}
        onChange={(v) => set("mass", v)}
      />
      <Segmented
        label="Taille"
        options={[
          { value: "cm", label: "centimètres" },
          { value: "ftin", label: "pieds et pouces" },
        ]}
        value={prefs.height}
        onChange={(v) => set("height", v)}
      />
      <Segmented
        label="Distance"
        options={[
          { value: "km", label: "kilomètres" },
          { value: "mi", label: "milles" },
        ]}
        value={prefs.distance}
        onChange={(v) => set("distance", v)}
      />
      <Segmented
        label="Vitesse"
        options={[
          { value: "kmh", label: "km/h" },
          { value: "mph", label: "mph" },
        ]}
        value={prefs.speed}
        onChange={(v) => set("speed", v)}
      />
      <Segmented
        label="Température"
        options={[
          { value: "C", label: "Celsius" },
          { value: "F", label: "Fahrenheit" },
        ]}
        value={prefs.temp}
        onChange={(v) => set("temp", v)}
      />
      <Segmented
        label="Volume"
        options={[
          { value: "ml", label: "millilitres" },
          { value: "floz", label: "onces liquides" },
        ]}
        value={prefs.volume}
        onChange={(v) => set("volume", v)}
      />
      <Segmented
        label="Énergie"
        options={[
          { value: "kcal", label: "kilocalories" },
          { value: "kJ", label: "kilojoules" },
        ]}
        value={prefs.energy}
        onChange={(v) => set("energy", v)}
      />

      {/* Aperçu immédiat sur des valeurs réelles */}
      <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-hi)] p-4">
        <p className="font-data text-[10px] tracking-[0.14em] text-[var(--text-mute)]">
          APERÇU
        </p>
        <p className="font-data mt-2 text-sm">
          {formatMass(sampleWeightKg, prefs).text} ·{" "}
          {formatHeight(sampleHeightCm, prefs).text} · {formatTemp(40, prefs).text}
        </p>
        <p className="mt-2 text-xs leading-relaxed text-[var(--text-faint)]">
          Rien n&apos;est réécrit en base : les masses restent en kilogrammes, les
          longueurs en centimètres, les températures en Celsius. La préférence ne change
          que la lecture, donc une mesure d&apos;hier reste comparable à celle de demain.
          La force reste en newtons — c&apos;est l&apos;unité du Voltra et des seuils du
          §5.
        </p>
      </div>

      <Segmented
        label="Niveau d'activité"
        options={(Object.keys(ACTIVITY_FACTORS) as ActivityLevel[]).map((k) => ({
          value: k,
          label: ACTIVITY_FACTORS[k].label.split(" — ")[0],
        }))}
        value={activity}
        onChange={setActivity}
      />
      <p className="text-xs text-[var(--text-faint)]">
        {ACTIVITY_FACTORS[activity].label} — facteur{" "}
        {ACTIVITY_FACTORS[activity].factor.toString().replace(".", ",")} appliqué au
        métabolisme de repos pour suggérer un couloir calorique.
      </p>

      {result ? (
        <div
          className={`rounded-lg border px-4 py-3 text-sm ${
            result.ok
              ? "border-[var(--primary-dim)]/50 bg-[var(--primary-dim)]/10 text-[var(--primary)]"
              : "border-[var(--red)]/40 bg-[var(--red)]/10 text-[var(--red)]"
          }`}
        >
          {result.message}
        </div>
      ) : null}

      <button
        type="button"
        onClick={save}
        disabled={pending || !dirty}
        className="w-full rounded-lg border border-[var(--border)] px-4 py-2.5 text-sm text-[var(--text-mute)] transition-colors duration-[120ms] hover:border-[var(--border-hi)] hover:text-[var(--text)] disabled:opacity-30"
      >
        {pending ? "Enregistrement…" : dirty ? "Enregistrer les préférences" : "À jour"}
      </button>
    </div>
  );
}
