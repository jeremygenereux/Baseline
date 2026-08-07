import { describe, expect, it } from "vitest";

import { Aggregator, ExportScanner } from "@/lib/health-import/apple-health";
import { toMetricRows } from "@/lib/health-import/rows";
import { findHealthExport, listZipEntries, openZipEntry, type ByteSource } from "@/lib/health-import/zip";

/**
 * Chaîne complète : ZIP → décompression → balayage en flux → agrégat → lignes.
 *
 * Les tests unitaires prouvent chaque maillon sur trois enregistrements. Celui-ci
 * prouve l'ensemble sur un export de la taille d'un vrai : 400 jours, plusieurs
 * sources concurrentes, du sommeil segmenté, des séances, des unités
 * impériales, et des types qu'on ignore.
 */

const DAYS = 400;
const START = Date.UTC(2025, 5, 1);

function stamp(ms: number, h: number, m = 0): string {
  const d = new Date(ms);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())} ${p(h)}:${p(m)}:00 -0400`;
}

function buildXml(): string {
  const lines: string[] = [];
  const add = (
    type: string,
    source: string,
    unit: string,
    start: string,
    end: string,
    value: string | number,
  ) =>
    lines.push(
      `<Record type="${type}" sourceName="${source}" unit="${unit}" startDate="${start}" endDate="${end}" value="${value}"/>`,
    );

  for (let i = 0; i < DAYS; i++) {
    const ms = START + i * 86_400_000;
    const prev = ms - 86_400_000;

    // Deux sources donnent la FC de repos le même jour.
    add("HKQuantityTypeIdentifierRestingHeartRate", "Apple Watch", "count/min", stamp(ms, 6), stamp(ms, 6), 48);
    add("HKQuantityTypeIdentifierRestingHeartRate", "iPhone", "count/min", stamp(ms, 7), stamp(ms, 7), 52);

    // 24 relevés de pas — c'est le cas qui ferait exploser la mémoire si on
    // gardait les échantillons.
    for (let k = 0; k < 24; k++) {
      add("HKQuantityTypeIdentifierStepCount", "Apple Watch", "count", stamp(ms, k), stamp(ms, k, 59), 400);
    }

    add("HKQuantityTypeIdentifierHeartRateVariabilitySDNN", "Apple Watch", "ms", stamp(ms, 3), stamp(ms, 3), 60);
    add("HKQuantityTypeIdentifierOxygenSaturation", "Apple Watch", "%", stamp(ms, 4), stamp(ms, 4), 0.97);
    add("HKQuantityTypeIdentifierBodyMass", "Withings", "kg", stamp(ms, 7, 2), stamp(ms, 7, 2), 78.5);
    add("HKQuantityTypeIdentifierDietaryEnergyConsumed", "Bevel", "kcal", stamp(ms, 12), stamp(ms, 12), 1200);
    add("HKQuantityTypeIdentifierDietaryEnergyConsumed", "Bevel", "kcal", stamp(ms, 19), stamp(ms, 19), 900);

    // Distance en miles : un export réglé en impérial doit ressortir en km.
    add("HKQuantityTypeIdentifierDistanceWalkingRunning", "Apple Watch", "mi", stamp(ms, 9), stamp(ms, 10), 5);

    // Nuit à cheval sur minuit, segmentée. Le « au lit » se termine avant
    // minuit et doit malgré tout compter pour la nuit qui commence.
    add("HKCategoryTypeIdentifierSleepAnalysis", "Apple Watch", "", stamp(prev, 22), stamp(prev, 23), "HKCategoryValueSleepAnalysisInBed");
    add("HKCategoryTypeIdentifierSleepAnalysis", "Apple Watch", "", stamp(prev, 23), stamp(ms, 1, 30), "HKCategoryValueSleepAnalysisAsleepCore");
    add("HKCategoryTypeIdentifierSleepAnalysis", "Apple Watch", "", stamp(ms, 1, 30), stamp(ms, 3), "HKCategoryValueSleepAnalysisAsleepDeep");
    add("HKCategoryTypeIdentifierSleepAnalysis", "Apple Watch", "", stamp(ms, 3), stamp(ms, 6, 30), "HKCategoryValueSleepAnalysisAsleepREM");

    // Un type absent du catalogue.
    add("HKQuantityTypeIdentifierInhalerUsage", "iPhone", "count", stamp(ms, 10), stamp(ms, 11), 1);
  }

  // Une séance par semaine, au format iOS 16 avec statistiques imbriquées.
  const workouts: string[] = [];
  for (let w = 0; w < DAYS; w += 7) {
    const ms = START + w * 86_400_000;
    workouts.push(
      `<Workout workoutActivityType="HKWorkoutActivityTypeHockey" duration="58.5" durationUnit="min" sourceName="Apple Watch" startDate="${stamp(ms, 20)}" endDate="${stamp(ms, 21)}">
  <WorkoutStatistics type="HKQuantityTypeIdentifierActiveEnergyBurned" sum="612" unit="kcal"/>
  <WorkoutStatistics type="HKQuantityTypeIdentifierHeartRate" average="148.4" maximum="181" unit="count/min"/>
 </Workout>`,
    );
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<HealthData locale="fr_CA">
 <ExportDate value="2026-08-02 09:14:22 -0400"/>
 <Me HKCharacteristicTypeIdentifierBiologicalSex="HKBiologicalSexMale"/>
${lines.join("\n")}
${workouts.join("\n")}
</HealthData>`;
}

async function zipOf(xml: string): Promise<ByteSource> {
  const enc = new TextEncoder();
  const name = enc.encode("apple_health_export/export.xml");
  const plain = enc.encode(xml);
  const data = new Uint8Array(
    await new Response(
      new Blob([plain as BlobPart]).stream().pipeThrough(new CompressionStream("deflate-raw")),
    ).arrayBuffer(),
  );

  const local = new Uint8Array(30 + name.length + data.length);
  const lv = new DataView(local.buffer);
  lv.setUint32(0, 0x04034b50, true);
  lv.setUint16(8, 8, true);
  lv.setUint32(18, data.length, true);
  lv.setUint32(22, plain.length, true);
  lv.setUint16(26, name.length, true);
  local.set(name, 30);
  local.set(data, 30 + name.length);

  const central = new Uint8Array(46 + name.length);
  const cv = new DataView(central.buffer);
  cv.setUint32(0, 0x02014b50, true);
  cv.setUint16(10, 8, true);
  cv.setUint32(20, data.length, true);
  cv.setUint32(24, plain.length, true);
  cv.setUint16(28, name.length, true);
  cv.setUint32(42, 0, true);
  central.set(name, 46);

  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, 1, true);
  ev.setUint16(10, 1, true);
  ev.setUint32(12, central.length, true);
  ev.setUint32(16, local.length, true);

  return new Blob([local as BlobPart, central as BlobPart, eocd as BlobPart]) as unknown as ByteSource;
}

describe("chaîne complète sur un export de 400 jours", () => {
  it("lit, agrège et convertit sans jamais matérialiser le fichier", async () => {
    const source = await zipOf(buildXml());

    const entry = findHealthExport(await listZipEntries(source))!;
    const stream = await openZipEntry(source, entry);
    const reader = stream
      .pipeThrough(new TextDecoderStream() as unknown as ReadableWritablePair<string, Uint8Array>)
      .getReader();

    const scanner = new ExportScanner();
    const agg = new Aggregator();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      const found = scanner.push(value);
      agg.add(found.records);
      agg.addWorkouts(found.workouts);
    }
    const rest = scanner.flush();
    agg.add(rest.records);
    agg.addWorkouts(rest.workouts);

    const result = agg.result();

    // 37 par jour : 2 FC + 24 pas + 1 VFC + 1 SpO₂ + 1 poids + 2 repas
    //             + 1 distance + 4 phases de sommeil + 1 type ignoré.
    expect(result.recordsSeen).toBe(DAYS * 37);

    const on = (metric: string) => result.values.filter((v) => v.metric === metric);

    // Les pas de la journée s'additionnent : 24 × 400.
    expect(on("steps")).toHaveLength(DAYS);
    expect(on("steps")[0].value).toBe(9600);
    expect(on("steps")[0].samples).toBe(24);

    // Deux sources concurrentes se moyennent, et les deux sont tracées.
    const rhr = on("resting_hr")[0];
    expect(rhr.value).toBe(50);
    expect(rhr.sources.sort()).toEqual(["Apple Watch", "iPhone"]);

    // Les deux repas s'additionnent.
    expect(on("diet_energy")[0].value).toBe(2100);

    // 5 miles ressortent en kilomètres, pas en « 5 ».
    expect(on("distance_walk_run")[0].value).toBeCloseTo(8.05, 2);

    // La saturation passe de 0,97 à 97 %.
    expect(on("spo2")[0].value).toBeCloseTo(97, 1);

    // Le sommeil : 2 h 30 + 1 h 30 + 3 h 30. Une nuit par jour, pas deux —
    // le segment « au lit » finissant à 23 h ne crée pas de nuit fantôme.
    expect(result.sleep).toHaveLength(DAYS);
    expect(result.sleep[0].totalMin).toBe(450);
    expect(result.sleep[0].deepMin).toBe(90);
    expect(result.sleep[0].remMin).toBe(210);
    expect(result.sleep[0].inBedMin).toBe(60);
    expect(result.sleep.every((n) => n.totalMin === 450)).toBe(true);

    // Les séances, avec leurs statistiques imbriquées.
    expect(result.workouts).toHaveLength(Math.ceil(DAYS / 7));
    expect(result.workouts[0].activity).toBe("Hockey");
    expect(result.workouts[0].energyKcal).toBe(612);
    expect(result.workouts[0].avgHr).toBe(148);

    // Le type hors catalogue est recensé, pas jeté en silence.
    expect(result.unmapped).toEqual([
      { type: "HKQuantityTypeIdentifierInhalerUsage", count: DAYS },
    ]);
    expect(result.badUnits).toEqual([]);

    // ── Les deux couches d'écriture ────────────────────────────
    const metricRows = toMetricRows(result);
    expect(metricRows.every((r) => Number.isFinite(r.value))).toBe(true);
    // Sept types d'enregistrement donnent huit mesures : la saturation en
    // produit deux, sa moyenne et son minimum du jour.
    expect([...new Set(metricRows.map((r) => r.metric))].sort()).toEqual([
      "body_mass",
      "diet_energy",
      "distance_walk_run",
      "hrv_sdnn",
      "resting_hr",
      "spo2",
      "spo2_min",
      "steps",
    ]);

    // L'import n'écrit plus dans `vitals_daily` ni `nutrition_daily` : elles
    // sont réservées à la saisie manuelle (invariant de `metrics/registry.ts`).
    // Tout ce que l'export contient part dans `health_daily`, `sleep_night` et
    // `health_workout`, et rien d'autre.
    expect(toMetricRows(result).length).toBe(result.values.length);
  });
});
