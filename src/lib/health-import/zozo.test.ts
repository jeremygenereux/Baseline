import { describe, expect, it } from "vitest";

import { IN_TO_CM, LB_TO_KG, parseZozoCsv } from "@/lib/health-import/zozo";

/** Deux lignes de l'export réel (compte réglé en impérial). */
const REAL_CSV = `succeeded_at,height,weight,bfp,bmi,neck,shoulders,upper_arm_left,upper_arm_right,forearm_left,forearm_right,chest,upper_waist,lower_waist,hips,thigh_left,thigh_right,calf_left,calf_right,ankle_left,ankle_right
2025-09-23 22:53:34Z,68.5,160.3,18.25,24.02,15.55,17.95,13.45,13.47,10.64,10.77,40.55,33.91,34.58,38.75,24.05,23.9,14.14,14.14,8.25,8.2
2026-02-01 23:34:44Z,68.5,163.36,18,24.47,15.57,17.92,13.26,13.23,10.65,10.78,40.3,33.63,34.46,39.02,24.41,24.12,14.15,14.1,8.32,8.24
`;

describe("lecture du CSV ZOZO", () => {
  it("détecte l'impérial sur la taille et convertit tout en SI", () => {
    const { scans, unit, skipped } = parseZozoCsv(REAL_CSV);
    expect(unit).toBe("imperial");
    expect(skipped).toHaveLength(0);
    expect(scans).toHaveLength(2);

    const [premier] = scans;
    // 68,5 po = 174,0 cm — cohérent avec le profil à 173 cm.
    expect(premier.heightCm).toBeCloseTo(68.5 * IN_TO_CM, 1);
    // 160,3 lb = 72,71 kg.
    expect(premier.weightKg).toBeCloseTo(160.3 * LB_TO_KG, 2);
    // 40,55 po de poitrine = 103,0 cm.
    expect(premier.circumferencesCm.chest_cm).toBeCloseTo(40.55 * IN_TO_CM, 1);
    // Le gras est sans dimension : intouché.
    expect(premier.bodyFatPct).toBe(18.25);
  });

  it("normalise l'horodatage et trie du plus ancien au plus récent", () => {
    const { scans } = parseZozoCsv(REAL_CSV);
    expect(scans[0].measuredAt).toBe("2025-09-23T22:53:34Z");
    expect(scans[1].measuredAt).toBe("2026-02-01T23:34:44Z");
  });

  it("laisse un export métrique tel quel", () => {
    const metric = `succeeded_at,height,weight,bfp,bmi,neck,shoulders,upper_arm_left,upper_arm_right,forearm_left,forearm_right,chest,upper_waist,lower_waist,hips,thigh_left,thigh_right,calf_left,calf_right,ankle_left,ankle_right
2026-01-01 10:00:00Z,174,73.5,18,24.3,39.5,45.6,34.2,34.2,27,27.4,103,86.1,87.8,98.4,61.1,60.7,35.9,35.9,21,20.8
`;
    const { scans, unit } = parseZozoCsv(metric);
    expect(unit).toBe("metric");
    expect(scans[0].heightCm).toBe(174);
    expect(scans[0].weightKg).toBe(73.5);
    expect(scans[0].circumferencesCm.chest_cm).toBe(103);
  });

  it("lit par nom d'en-tête, pas par position", () => {
    // Les deux colonnes utiles sont inversées : le résultat ne bouge pas.
    const shuffled = `height,succeeded_at,weight,bfp,bmi,neck,shoulders,upper_arm_left,upper_arm_right,forearm_left,forearm_right,chest,upper_waist,lower_waist,hips,thigh_left,thigh_right,calf_left,calf_right,ankle_left,ankle_right
68.5,2025-09-23 22:53:34Z,160.3,18.25,24.02,15.55,17.95,13.45,13.47,10.64,10.77,40.55,33.91,34.58,38.75,24.05,23.9,14.14,14.14,8.25,8.2
`;
    const { scans } = parseZozoCsv(shuffled);
    expect(scans[0].weightKg).toBeCloseTo(160.3 * LB_TO_KG, 2);
  });

  it("écarte une ligne sans horodatage au lieu d'inventer une date", () => {
    const broken = REAL_CSV.replace("2026-02-01 23:34:44Z", "hier soir");
    const { scans, skipped } = parseZozoCsv(broken);
    expect(scans).toHaveLength(1);
    expect(skipped[0].reason).toContain("horodatage");
  });

  it("refuse un fichier qui n'est pas l'export ZOZO", () => {
    const { scans, skipped } = parseZozoCsv("date,valeur\n2026-01-01,42\n");
    expect(scans).toHaveLength(0);
    expect(skipped[0].reason).toContain("en-têtes");
  });
});
