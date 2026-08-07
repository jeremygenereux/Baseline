"use client";

import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";

import { saveProfile, type ActionResult } from "@/app/profil/actions";
import { NumberField, Segmented, TextField, Toggle } from "@/components/ui/form-controls";
import type { Profile } from "@/lib/profile-types";
import { applyServerFieldErrors } from "@/lib/schemas/form-utils";

/**
 * « Non renseigné » est une option explicite : sans elle, le premier bouton
 * paraîtrait sélectionné alors que rien n'est enregistré — un champ vide qui
 * ressemble à un choix.
 */
const UNSET = "";

const BLOOD_TYPES = [
  { value: UNSET, label: "—" },
  ...["A+", "A−", "B+", "B−", "AB+", "AB−", "O+", "O−"].map((b) => ({ value: b, label: b })),
];
const SEXES = [
  { value: UNSET, label: "—" },
  { value: "M", label: "Masculin" },
  { value: "F", label: "Féminin" },
  { value: "X", label: "Autre" },
];

interface Values {
  fullName: string;
  dob: string;
  heightCm: string;
  email: string;
  phone: string;
  emergencyName: string;
  emergencyPhone: string;
  allergies: string;
  conditions: string;
  notes: string;
  hrMax: string;
  hrRestBase: string;
  vt1Hr: string;
  z2CeilingHr: string;
  habitualBedtime: string;
}

export function ProfileForm({ profile }: { profile: Profile }) {
  const [sex, setSex] = useState(profile.sex ?? "");
  const [bloodType, setBloodType] = useState(profile.bloodType ?? "");
  const [hrMaxIsDefault, setHrMaxIsDefault] = useState(profile.hrMaxIsDefault);
  const [result, setResult] = useState<ActionResult | null>(null);
  const [pending, startTransition] = useTransition();

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<Values>({
    defaultValues: {
      fullName: profile.fullName,
      dob: profile.dob ?? "",
      heightCm: profile.heightCm?.toString() ?? "",
      email: profile.email ?? "",
      phone: profile.phone ?? "",
      emergencyName: profile.emergencyName ?? "",
      emergencyPhone: profile.emergencyPhone ?? "",
      allergies: profile.allergies ?? "",
      conditions: profile.conditions ?? "",
      notes: profile.notes ?? "",
      hrMax: profile.hrMax?.toString() ?? "",
      hrRestBase: profile.hrRestBase?.toString() ?? "",
      vt1Hr: profile.vt1Hr?.toString() ?? "",
      z2CeilingHr: profile.z2CeilingHr?.toString() ?? "",
      // Postgres rend `23:00:00` ; l'input `time` veut `HH:MM`.
      habitualBedtime: (profile.habitualBedtime ?? "").slice(0, 5),
    },
  });

  const onSubmit = handleSubmit((raw) => {
    setResult(null);
    startTransition(async () => {
      const res = await saveProfile({ ...raw, sex, bloodType, hrMaxIsDefault });
      // Sans ça, un refus s'affiche « Saisie incomplète ou hors bornes » sans
      // dire quel champ faute — indiagnosticable pour qui remplit le formulaire.
      applyServerFieldErrors(res.fieldErrors, setError);
      setResult(res);
    });
  });

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      <section className="space-y-4">
        <p className="font-data text-xs tracking-[0.16em] text-[var(--text-faint)]">
          IDENTITÉ
        </p>
        <TextField label="Nom complet" error={errors.fullName?.message} {...register("fullName")} />
        <div className="grid grid-cols-2 gap-4">
          <TextField
            label="Date de naissance"
            type="date"
            error={errors.dob?.message}
            {...register("dob")}
          />
          <NumberField
            label="Taille"
            unit="cm"
            hint="Sert au contrôle d'échelle des scans 3D."
            error={errors.heightCm?.message}
            {...register("heightCm")}
          />
        </div>
        <Segmented label="Sexe" options={SEXES} value={sex} onChange={setSex} />
        <Segmented
          label="Groupe sanguin"
          options={BLOOD_TYPES}
          value={bloodType}
          onChange={setBloodType}
        />
      </section>

      <section className="space-y-4 border-t border-[var(--border)] pt-6">
        <p className="font-data text-xs tracking-[0.16em] text-[var(--text-faint)]">
          CONTACT
        </p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <TextField label="Courriel" type="email" error={errors.email?.message} {...register("email")} />
          <TextField label="Téléphone" type="tel" {...register("phone")} />
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <TextField label="Contact d'urgence" {...register("emergencyName")} />
          <TextField label="Téléphone d'urgence" type="tel" {...register("emergencyPhone")} />
        </div>
      </section>

      <section className="space-y-4 border-t border-[var(--border)] pt-6">
        <p className="font-data text-xs tracking-[0.16em] text-[var(--text-faint)]">
          SANTÉ
        </p>
        <TextField label="Allergies" placeholder="Aucune" {...register("allergies")} />
        <TextField label="Conditions" placeholder="Aucune" {...register("conditions")} />
        <TextField label="Notes" {...register("notes")} />
        <p className="text-xs leading-relaxed text-[var(--text-faint)]">
          Ces champs sont là pour être lus par un humain en cas de besoin. Aucune règle
          ne s&apos;en sert, et BaseLine n&apos;est pas un dispositif médical.
        </p>
      </section>

      <section className="space-y-4 border-t border-[var(--border)] pt-6">
        <p className="font-data text-xs tracking-[0.16em] text-[var(--text-faint)]">
          REPÈRES PHYSIOLOGIQUES
        </p>
        <p className="text-xs leading-relaxed text-[var(--text-mute)]">
          Ce sont des mesures, pas des objectifs. Elles calibrent les zones FC, la porte
          de validité V_HRMAX et le blocage préventif — les changer change les verdicts
          de l&apos;app.
        </p>
        <div className="grid grid-cols-2 gap-4">
          <NumberField
            label="FC max"
            unit="bpm"
            hint="Mesurée au CPET, pas 220 − âge."
            error={errors.hrMax?.message}
            {...register("hrMax")}
          />
          <NumberField
            label="FC repos baseline"
            unit="bpm"
            hint="Arme V_ILLNESS au-delà de +5."
            error={errors.hrRestBase?.message}
            {...register("hrRestBase")}
          />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <NumberField label="Seuil ventilatoire (VT1)" unit="bpm" {...register("vt1Hr")} />
          <NumberField label="Plafond Z2" unit="bpm" {...register("z2CeilingHr")} />
        </div>
        <TextField
          label="Heure de coucher habituelle"
          type="time"
          hint="Situe le spa dans la soirée — le §4.2 le veut 1 à 2 h avant."
          {...register("habitualBedtime")}
        />
        <Toggle
          label="FC max encore à sa valeur par défaut"
          checked={hrMaxIsDefault}
          onChange={setHrMaxIsDefault}
          hint="Tant que c'est coché, l'écran Aérobie affiche un avertissement permanent."
        />
      </section>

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
        type="submit"
        disabled={pending}
        className="w-full rounded-lg border border-[var(--primary-dim)] bg-[var(--primary-dim)]/20 px-4 py-3 font-medium text-[var(--primary)] transition-colors duration-[120ms] hover:bg-[var(--primary-dim)]/30 disabled:opacity-40"
      >
        {pending ? "Enregistrement…" : "Enregistrer le profil"}
      </button>
    </form>
  );
}
