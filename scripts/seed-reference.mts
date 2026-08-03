/**
 * BASELINE — seed des données de référence (§9, hors hockey).
 *
 * Insère le profil, les zones FC, le scan du 2 août, les trois tests
 * isométriques du 1er août et les deux tests aérobies — en faisant passer
 * chaque mesure par le moteur de validité, de sorte que `is_valid` et
 * `validity_flags` en base soient produits par le même code que l'app.
 *
 *   npm run seed:reference
 *
 * Le seed hockey (6 matchs, ~77 shifts) vit dans `scripts/seed-hockey.ts` et
 * dépend du parsing de `Performances.numbers`.
 */

import { createClient } from "@supabase/supabase-js";
import {
  CPET_2024_12_03,
  ISOMETRIC_2026_08_01,
  LEGER_2026_08_01,
  PROFILE,
  RHR_2026_08_01,
  SCAN_2026_08_02,
} from "../src/lib/fixtures/reference-2026-08.ts";
import {
  validateAerobicTest,
  validateIsometricSession,
} from "../src/lib/rules/validity.ts";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !key) {
  console.error(
    "NEXT_PUBLIC_SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY sont requis.\n" +
      "En local : `supabase status` donne les deux.",
  );
  process.exit(1);
}

const db = createClient(url, key, { auth: { persistSession: false } });

function check(label: string, error: { message: string } | null): void {
  if (error) {
    console.error(`✗ ${label} — ${error.message}`);
    process.exit(1);
  }
  console.log(`✓ ${label}`);
}

// ─────────────────────────────────────────────────────────────
// Profil et zones FC (§9)
// ─────────────────────────────────────────────────────────────

const { error: profileErr } = await db.from("athlete_profile").insert({
  full_name: PROFILE.fullName,
  dob: PROFILE.dob,
  height_cm: PROFILE.heightCm,
  hr_max: PROFILE.hrMax,
  hr_rest_base: PROFILE.hrRestBase,
  vt1_hr: PROFILE.vt1Hr,
  z2_ceiling_hr: PROFILE.z2CeilingHr,
  vo2max_lab: PROFILE.vo2maxLab,
  vo2max_lab_date: PROFILE.vo2maxLabDate,
  vo2max_lab_abs: PROFILE.vo2maxLabAbs,
  hr_max_is_default: PROFILE.hrMaxIsDefault,
});
check("profil", profileErr);

// Zones calibrées sur FC max 193, VT1 157, plafond Z2 strict 135 (§6.5).
const { error: zoneErr } = await db.from("hr_zone").upsert(
  [
    { zone: "Z1", hr_min: 0, hr_max: 115, purpose: "Récupération active" },
    { zone: "Z2", hr_min: 116, hr_max: 135, purpose: "Base aérobie — plafond strict" },
    { zone: "Z3", hr_min: 136, hr_max: 156, purpose: "Tempo" },
    { zone: "Z4", hr_min: 157, hr_max: 174, purpose: "Seuil — VT1 à 157" },
    { zone: "Z5", hr_min: 175, hr_max: 193, purpose: "VO₂max" },
  ],
  { onConflict: "zone" },
);
check("zones FC", zoneErr);

// ─────────────────────────────────────────────────────────────
// Composition corporelle
// ─────────────────────────────────────────────────────────────

const { error: scanErr } = await db.from("body_scan").upsert(
  {
    measured_at: SCAN_2026_08_02.measuredAt,
    weight_kg: SCAN_2026_08_02.weightKg,
    fat_pct: SCAN_2026_08_02.fatPct,
    fat_mass_kg: SCAN_2026_08_02.fatMassKg,
    muscle_mass_kg: SCAN_2026_08_02.muscleMassKg,
    muscle_trunk_kg: SCAN_2026_08_02.muscleTrunkKg,
    muscle_arm_l_kg: SCAN_2026_08_02.muscleArmLKg,
    muscle_arm_r_kg: SCAN_2026_08_02.muscleArmRKg,
    muscle_leg_l_kg: SCAN_2026_08_02.muscleLegLKg,
    muscle_leg_r_kg: SCAN_2026_08_02.muscleLegRKg,
  },
  { onConflict: "measured_at" },
);
check("scan corporel 2026-08-02", scanErr);

// FC repos du 1er août — c'est elle qui arme V_ILLNESS et le blocage préventif.
const { error: vitalsErr } = await db.from("vitals_daily").upsert(
  { measured_on: "2026-08-01", rhr: Math.round(RHR_2026_08_01), illness: true },
  { onConflict: "measured_on" },
);
check("vitaux 2026-08-01", vitalsErr);

// ─────────────────────────────────────────────────────────────
// Tests isométriques — validité calculée par le moteur (§5)
// ─────────────────────────────────────────────────────────────

const isoResults = new Map(
  validateIsometricSession(ISOMETRIC_2026_08_01, {
    rhrToday: RHR_2026_08_01,
    rhrBaseline: PROFILE.hrRestBase,
    lastValidSetupIdByType: {},
    lastBodyScanWeightKg: SCAN_2026_08_02.weightKg,
  }).map((r) => [r.testId, r.validity]),
);

const { error: isoErr } = await db.from("isometric_test").insert(
  ISOMETRIC_2026_08_01.map((t) => {
    const v = isoResults.get(t.id)!;
    return {
      performed_at: t.performedAt,
      test_type: t.testType,
      side: t.side,
      attempt_no: t.attemptNo,
      peak_force_n: t.peakForceN,
      rfd_100ms: t.rfd100ms,
      time_to_peak_s: t.timeToPeakS,
      impulse_100ms: t.impulse100ms,
      relative_force_pct: t.relativeForcePct,
      test_duration_s: t.testDurationS,
      bodyweight_kg: t.bodyweightKg,
      is_valid: v.isValid,
      validity_flags: v.flagIds,
      notes: v.flags.map((f) => f.message).join(" "),
    };
  }),
);
check("3 tests isométriques du 2026-08-01 (invalides)", isoErr);

// ─────────────────────────────────────────────────────────────
// Tests aérobies
// ─────────────────────────────────────────────────────────────

const aerobicRows = [
  { test: CPET_2024_12_03, rhr: null as number | null },
  { test: LEGER_2026_08_01, rhr: RHR_2026_08_01 },
].map(({ test, rhr }) => {
  const v = validateAerobicTest(test, {
    rhrToday: rhr,
    rhrBaseline: PROFILE.hrRestBase,
    profileHrMax: PROFILE.hrMax,
  });
  return {
    performed_at: test.performedAt,
    protocol: test.protocol,
    bodyweight_kg: test.bodyweightKg,
    stage_reached: test.stageReached,
    vo2max_rel: test.vo2maxRel,
    vo2max_abs_measured: test.vo2maxAbsMeasured,
    hr_max_observed: test.hrMaxObserved,
    rq_max: test.rqMax,
    is_valid: v.isValid,
    validity_flags: v.flagIds,
    notes: v.flags.map((f) => f.message).join(" "),
  };
});

const { error: aeroErr } = await db.from("aerobic_test").insert(aerobicRows);
check("CPET 2024-12-03 + Léger 2026-08-01", aeroErr);

// ─────────────────────────────────────────────────────────────
// Contrôle : ce que le moteur a écrit en base
// ─────────────────────────────────────────────────────────────

const { data: written } = await db
  .from("isometric_test")
  .select("test_type, side, is_valid, validity_flags")
  .order("performed_at");

console.log("\nVerdicts du moteur de validité :");
for (const row of written ?? []) {
  console.log(
    `  ${row.test_type.padEnd(9)} ${String(row.side).padEnd(9)} ` +
      `${row.is_valid ? "valide" : "INVALIDE"}  ${(row.validity_flags ?? []).join(", ")}`,
  );
}

const { data: aero } = await db
  .from("aerobic_test")
  .select("protocol, vo2max_rel, vo2max_abs, vo2max_abs_measured, is_valid, validity_flags")
  .order("performed_at");

console.log("\nVO₂max relatif et absolu (§4.3) :");
for (const row of aero ?? []) {
  console.log(
    `  ${row.protocol.padEnd(9)} ${row.vo2max_rel} mL/kg/min · ` +
      `${row.vo2max_abs_measured ?? row.vo2max_abs} mL/min  ` +
      `${row.is_valid ? "valide" : "INVALIDE"} ${(row.validity_flags ?? []).join(", ")}`,
  );
}
