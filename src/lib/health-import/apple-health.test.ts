import { describe, expect, it } from "vitest";

import {
  ExportScanner,
  aggregate,
  localHour,
  minutesBetween,
  preferredSource,
  sleepDay,
  type AppleRecord,
} from "@/lib/health-import/apple-health";
import { metricsFor, normalizeUnit } from "@/lib/health-import/catalog";

function rec(over: Partial<AppleRecord> = {}): AppleRecord {
  return {
    type: "HKQuantityTypeIdentifierStepCount",
    sourceName: "iPhone de Jérémy",
    unit: "count",
    startDate: "2026-07-01 08:00:00 -0400",
    endDate: "2026-07-01 08:10:00 -0400",
    value: "500",
    ...over,
  };
}

describe("balayage en flux de l'export.xml", () => {
  const XML = `<?xml version="1.0" encoding="UTF-8"?>
<HealthData locale="fr_CA">
 <Record type="HKQuantityTypeIdentifierStepCount" sourceName="Apple Watch" unit="count" startDate="2026-07-01 08:00:00 -0400" endDate="2026-07-01 08:10:00 -0400" value="812"/>
 <Record type="HKQuantityTypeIdentifierRestingHeartRate" sourceName="Apple Watch" unit="count/min" startDate="2026-07-01 12:00:00 -0400" endDate="2026-07-01 12:00:00 -0400" value="48"/>
</HealthData>`;

  it("lit les enregistrements d'un document complet", () => {
    const { records } = new ExportScanner().push(XML);
    expect(records).toHaveLength(2);
    expect(records[0].value).toBe("812");
    expect(records[1].type).toBe("HKQuantityTypeIdentifierRestingHeartRate");
  });

  it("recolle un enregistrement coupé entre deux morceaux", () => {
    // Le cas qui casse un import d'un fichier de 800 Mo : la frontière de
    // morceau tombe au milieu d'une balise.
    const cut = 220;
    const scanner = new ExportScanner();
    const first = scanner.push(XML.slice(0, cut)).records;
    const second = scanner.push(XML.slice(cut)).records;
    expect([...first, ...second]).toHaveLength(2);
    expect([...first, ...second][0].value).toBe("812");
  });

  it("donne le même résultat quel que soit le découpage", () => {
    for (const size of [1, 7, 64, 301]) {
      const scanner = new ExportScanner();
      const all: AppleRecord[] = [];
      for (let i = 0; i < XML.length; i += size) {
        all.push(...scanner.push(XML.slice(i, i + size)).records);
      }
      all.push(...scanner.flush().records);
      expect(all.map((r) => r.value)).toEqual(["812", "48"]);
    }
  });
});

describe("séances", () => {
  const WORKOUT = `<Workout workoutActivityType="HKWorkoutActivityTypeHockey" duration="58.5" durationUnit="min" sourceName="Apple Watch" startDate="2026-01-10 20:00:00 -0500" endDate="2026-01-10 21:00:00 -0500">
  <WorkoutStatistics type="HKQuantityTypeIdentifierActiveEnergyBurned" sum="612" unit="kcal"/>
  <WorkoutStatistics type="HKQuantityTypeIdentifierHeartRate" average="148.4" maximum="181" unit="count/min"/>
 </Workout>`;

  it("lit une séance et ses statistiques imbriquées", () => {
    // Depuis iOS 16, distance et calories ne sont plus des attributs mais des
    // balises filles : les ignorer viderait chaque séance de sa substance.
    const { workouts } = new ExportScanner().push(WORKOUT);
    expect(workouts).toHaveLength(1);

    const { workouts: sessions } = aggregate([], workouts);
    expect(sessions[0].activity).toBe("Hockey");
    expect(sessions[0].durationMin).toBe(58.5);
    expect(sessions[0].energyKcal).toBe(612);
    expect(sessions[0].avgHr).toBe(148);
    expect(sessions[0].maxHr).toBe(181);
  });

  it("lit aussi l'ancien format, où tout est en attributs", () => {
    const old = `<Workout workoutActivityType="HKWorkoutActivityTypeRunning" duration="42" durationUnit="min" totalDistance="8.2" totalDistanceUnit="km" totalEnergyBurned="480" totalEnergyBurnedUnit="kcal" sourceName="iPhone" startDate="2025-05-02 07:00:00 -0400" endDate="2025-05-02 07:42:00 -0400"/>`;
    const { workouts } = new ExportScanner().push(old);
    const { workouts: sessions } = aggregate([], workouts);
    expect(sessions[0].distanceKm).toBe(8.2);
    expect(sessions[0].energyKcal).toBe(480);
  });

  it("recolle une séance coupée entre deux morceaux", () => {
    // Un bloc de séance s'étale sur plusieurs lignes : la frontière tombe
    // fatalement au milieu tôt ou tard.
    for (const size of [1, 13, 90]) {
      const scanner = new ExportScanner();
      const all = [];
      for (let i = 0; i < WORKOUT.length; i += size) {
        all.push(...scanner.push(WORKOUT.slice(i, i + size)).workouts);
      }
      all.push(...scanner.flush().workouts);
      expect(all).toHaveLength(1);
      expect(all[0].stats.ActiveEnergyBurned.sum).toBe(612);
    }
  });

  it("écarte les séances strictement identiques", () => {
    // Un export Apple en contient. Les envoyer telles quelles fait échouer TOUT
    // le lot : Postgres refuse un « ON CONFLICT DO UPDATE » dont la même clé
    // apparaît deux fois dans une seule instruction.
    const { workouts } = new ExportScanner().push(WORKOUT + WORKOUT);
    expect(workouts).toHaveLength(2);

    const result = aggregate([], workouts);
    expect(result.workouts).toHaveLength(1);
    expect(result.duplicateWorkouts).toBe(1);
  });

  it("garde le doublon le mieux renseigné", () => {
    // Entre deux copies, l'une porte parfois les statistiques que l'autre n'a pas.
    const nu = `<Workout workoutActivityType="HKWorkoutActivityTypeHockey" duration="58.5" durationUnit="min" sourceName="Apple Watch" startDate="2026-01-10 20:00:00 -0500" endDate="2026-01-10 21:00:00 -0500"/>`;
    const { workouts } = new ExportScanner().push(nu + WORKOUT);
    const result = aggregate([], workouts);

    expect(result.workouts).toHaveLength(1);
    expect(result.workouts[0].energyKcal).toBe(612);
    expect(result.duplicateWorkouts).toBe(1);
  });

  it("ne confond pas deux séances qui ne diffèrent que par la source", () => {
    // La montre et le téléphone enregistrent parfois la même sortie : ce sont
    // deux enregistrements distincts, pas un doublon.
    const phone = WORKOUT.replace('sourceName="Apple Watch"', 'sourceName="iPhone"');
    const { workouts } = new ExportScanner().push(WORKOUT + phone);
    expect(aggregate([], workouts).workouts).toHaveLength(2);
  });

  it("ne confond pas une séance avec les enregistrements qui la suivent", () => {
    const mixed = `${WORKOUT}<Record type="HKQuantityTypeIdentifierStepCount" sourceName="Apple Watch" unit="count" startDate="2026-01-10 22:00:00 -0500" endDate="2026-01-10 22:10:00 -0500" value="300"/>`;
    const { records, workouts } = new ExportScanner().push(mixed);
    expect(workouts).toHaveLength(1);
    expect(records).toHaveLength(1);
    expect(records[0].value).toBe("300");
  });
});

describe("catalogue et unités", () => {
  it("range la SDNN d'Apple à part de la RMSSD", () => {
    // Apple ne mesure que la SDNN. L'écrire dans hrv_rmssd corromprait la
    // moyenne 28 jours du HRI en mélangeant deux grandeurs distinctes.
    const [m] = metricsFor("HKQuantityTypeIdentifierHeartRateVariabilitySDNN");
    expect(m.key).toBe("hrv_sdnn");
    expect(m.note).toContain("SDNN");
  });

  it("convertit les miles en kilomètres", () => {
    // Un export américain écrit des miles. Lire la valeur sans regarder
    // l'unité donnerait des distances 1,6 fois trop courtes, sans erreur.
    expect(normalizeUnit(5, "mi", "km")).toBeCloseTo(8.04672, 4);
    expect(normalizeUnit(5, "km", "km")).toBe(5);
  });

  it("convertit les livres, les kilojoules et les degrés Fahrenheit", () => {
    expect(normalizeUnit(180, "lb", "kg")).toBeCloseTo(81.6466, 3);
    expect(normalizeUnit(1000, "kJ", "kcal")).toBeCloseTo(239.0057, 3);
    expect(normalizeUnit(98.6, "degF", "°C")).toBeCloseTo(37, 5);
  });

  it("écarte une unité qu'elle ne sait pas convertir plutôt que de la croire", () => {
    // La retenir telle quelle donnerait une valeur fausse d'apparence normale.
    expect(normalizeUnit(5, "furlongs", "km")).toBeNull();
  });

  it("connaît les variantes d'écriture d'Apple", () => {
    // Apple écrit `km/hr`, pas `km/h`. La variante manquante a fait écarter
    // deux cents jours de vitesse de marche au premier essai réel.
    expect(normalizeUnit(5.1, "km/hr", "km/h")).toBe(5.1);
    expect(normalizeUnit(3, "mi/hr", "km/h")).toBeCloseTo(4.828, 3);
  });

  it("met la saturation à l'échelle : Apple écrit 0,97 pour 97 %", () => {
    const { values } = aggregate([
      rec({ type: "HKQuantityTypeIdentifierOxygenSaturation", unit: "%", value: "0.97" }),
    ]);
    expect(values.find((v) => v.metric === "spo2")!.value).toBeCloseTo(97, 5);
  });

  it("alimente deux mesures depuis un même type", () => {
    // La fréquence cardiaque donne à la fois une moyenne et un maximum.
    const { values } = aggregate([
      rec({ type: "HKQuantityTypeIdentifierHeartRate", unit: "count/min", value: "120" }),
      rec({ type: "HKQuantityTypeIdentifierHeartRate", unit: "count/min", value: "180" }),
    ]);
    expect(values.find((v) => v.metric === "heart_rate")!.value).toBe(150);
    expect(values.find((v) => v.metric === "heart_rate_max")!.value).toBe(180);
  });

  it("recense les types inconnus au lieu de les jeter en silence", () => {
    const { unmapped, values } = aggregate([
      rec({ type: "HKQuantityTypeIdentifierInhalerUsage" }),
      rec({ type: "HKQuantityTypeIdentifierInhalerUsage" }),
    ]);
    expect(values).toHaveLength(0);
    expect(unmapped).toEqual([
      { type: "HKQuantityTypeIdentifierInhalerUsage", count: 2 },
    ]);
  });
});

describe("agrégation quotidienne", () => {
  it("additionne les pas et moyenne la fréquence de repos", () => {
    const { values } = aggregate([
      rec({ value: "500" }),
      rec({ value: "700", startDate: "2026-07-01 09:00:00 -0400" }),
      rec({
        type: "HKQuantityTypeIdentifierRestingHeartRate",
        unit: "count/min",
        value: "48",
        startDate: "2026-07-01 12:00:00 -0400",
      }),
      rec({
        type: "HKQuantityTypeIdentifierRestingHeartRate",
        unit: "count/min",
        value: "52",
        startDate: "2026-07-01 13:00:00 -0400",
      }),
    ]);
    const steps = values.find((v) => v.metric === "steps")!;
    const rhr = values.find((v) => v.metric === "resting_hr")!;
    expect(steps.value).toBe(1200);
    expect(rhr.value).toBe(50);
    expect(steps.samples).toBe(2);
  });

  it("garde la dernière pesée de la journée, pas leur moyenne", () => {
    // Deux montées sur la balance le même matin : la seconde est la bonne.
    const { values } = aggregate([
      rec({ type: "HKQuantityTypeIdentifierBodyMass", unit: "kg", value: "78.4", startDate: "2026-07-01 07:00:00 -0400" }),
      rec({ type: "HKQuantityTypeIdentifierBodyMass", unit: "kg", value: "78.1", startDate: "2026-07-01 07:05:00 -0400" }),
    ]);
    expect(values.find((v) => v.metric === "body_mass")!.value).toBeCloseTo(78.1, 5);
  });

  it("préfère Withings à la montre pour le poids", () => {
    expect(preferredSource(["Apple Watch", "Withings Health Mate"])).toBe(
      "Withings Health Mate",
    );
  });

  it("écarte les valeurs non numériques sans planter", () => {
    const { values } = aggregate([rec({ value: "" }), rec({ value: "300" })]);
    expect(values[0].value).toBe(300);
  });
});

describe("événements de catégorie", () => {
  it("compte les heures debout — Stood vaut une heure, Idle vaut zéro", () => {
    const result = aggregate([
      rec({ type: "HKCategoryTypeIdentifierAppleStandHour", value: "HKCategoryValueAppleStandHourStood" }),
      rec({ type: "HKCategoryTypeIdentifierAppleStandHour", value: "HKCategoryValueAppleStandHourStood", startDate: "2026-07-01 10:00:00 -0400" }),
      rec({ type: "HKCategoryTypeIdentifierAppleStandHour", value: "HKCategoryValueAppleStandHourIdle", startDate: "2026-07-01 11:00:00 -0400" }),
    ]);
    const { values, unmapped } = result;
    const stand = values.find((v) => v.metric === "stand_hours");
    expect(stand?.value).toBe(2);
    expect(unmapped).toHaveLength(0);
  });

  it("regroupe les symptômes sous une seule clé quotidienne", () => {
    // Neuf types pour vingt-deux enregistrements en cinq ans : ce qui se
    // croise, c'est « quelque chose ne va pas ce jour-là ».
    const result = aggregate([
      rec({ type: "HKCategoryTypeIdentifierHeadache", value: "HKCategoryValueSeverityModerate" }),
      rec({ type: "HKCategoryTypeIdentifierSoreThroat", value: "HKCategoryValueSeverityMild" }),
      rec({ type: "HKCategoryTypeIdentifierNightSweats", value: "HKCategoryValueSeverityUnspecified", startDate: "2026-07-02 03:00:00 -0400" }),
    ]);
    const { values } = result;
    expect(values.filter((v) => v.metric === "symptom_count")).toHaveLength(2);
    expect(values.find((v) => v.metric === "symptom_count" && v.day === "2026-07-01")?.value).toBe(2);
  });

  it("compte les événements d'hygiène et d'alerte, valeur ignorée", () => {
    const result = aggregate([
      rec({ type: "HKCategoryTypeIdentifierToothbrushingEvent", value: "HKCategoryValueNotApplicable" }),
      rec({ type: "HKCategoryTypeIdentifierHighHeartRateEvent", value: "HKCategoryValueNotApplicable" }),
    ]);
    const { values } = result;
    expect(values.find((v) => v.metric === "toothbrushing_count")?.value).toBe(1);
    expect(values.find((v) => v.metric === "high_hr_events")?.value).toBe(1);
  });

  it("écarte la taille et l'objectif de sommeil avec leur raison — pas en « non catalogué »", () => {
    const result = aggregate([
      rec({ type: "HKQuantityTypeIdentifierHeight", unit: "cm", value: "173" }),
      rec({ type: "HKDataTypeSleepDurationGoal", unit: "hr", value: "8" }),
    ]);
    const { unmapped, excluded, values } = result;
    expect(unmapped).toHaveLength(0);
    expect(values).toHaveLength(0);
    expect(excluded.map((e) => e.type).sort()).toEqual([
      "HKDataTypeSleepDurationGoal",
      "HKQuantityTypeIdentifierHeight",
    ]);
    expect(excluded.every((e) => e.reason.length > 10)).toBe(true);
  });

  it("convertit les micronutriments vers leur unité de référence", () => {
    const result = aggregate([
      // Sélénium exporté en mg — la référence est en µg.
      rec({ type: "HKQuantityTypeIdentifierDietarySelenium", unit: "mg", value: "0.055" }),
      rec({ type: "HKQuantityTypeIdentifierNumberOfAlcoholicBeverages", unit: "count", value: "2" }),
    ]);
    const { values } = result;
    expect(values.find((v) => v.metric === "diet_selenium")?.value).toBeCloseTo(55, 6);
    expect(values.find((v) => v.metric === "alcohol_drinks")?.value).toBe(2);
  });
});

describe("sommeil", () => {
  it("rattache une nuit à cheval sur minuit au matin où elle finit", () => {
    expect(sleepDay("2026-07-02 06:30:00 -0400")).toBe("2026-07-02");
  });

  it("rattache un segment finissant en soirée à la nuit qui commence", () => {
    // Le « au lit » de 22 h à 23 h se termine la veille. Le ranger à sa date
    // de fin créerait une nuit fantôme, sans une minute de sommeil.
    expect(sleepDay("2026-07-01 23:00:00 -0400")).toBe("2026-07-02");
    // Une sieste qui finit l'après-midi reste au jour où elle finit.
    expect(sleepDay("2026-07-01 15:00:00 -0400")).toBe("2026-07-01");
  });

  const night = (value: string, start: string, end: string) =>
    rec({
      type: "HKCategoryTypeIdentifierSleepAnalysis",
      value,
      startDate: start,
      endDate: end,
    });

  it("sépare les phases, le temps éveillé et le temps au lit", () => {
    const { sleep } = aggregate([
      night("HKCategoryValueSleepAnalysisAsleepCore", "2026-07-01 23:00:00 -0400", "2026-07-02 01:00:00 -0400"),
      night("HKCategoryValueSleepAnalysisAsleepDeep", "2026-07-02 01:00:00 -0400", "2026-07-02 02:30:00 -0400"),
      night("HKCategoryValueSleepAnalysisAsleepREM", "2026-07-02 02:30:00 -0400", "2026-07-02 03:30:00 -0400"),
      night("HKCategoryValueSleepAnalysisAwake", "2026-07-02 03:30:00 -0400", "2026-07-02 03:45:00 -0400"),
      // « au lit sans dormir » ne compte pas comme du sommeil
      night("HKCategoryValueSleepAnalysisInBed", "2026-07-01 22:00:00 -0400", "2026-07-01 23:00:00 -0400"),
    ]);

    expect(sleep).toHaveLength(1);
    expect(sleep[0].day).toBe("2026-07-02");
    expect(sleep[0].totalMin).toBe(270);
    expect(sleep[0].deepMin).toBe(90);
    expect(sleep[0].remMin).toBe(60);
    expect(sleep[0].coreMin).toBe(120);
    expect(sleep[0].awakeMin).toBe(15);
    expect(sleep[0].inBedMin).toBe(60);
  });

  it("retient l'heure du coucher et celle du lever", () => {
    const { sleep } = aggregate([
      night("HKCategoryValueSleepAnalysisAsleepCore", "2026-07-01 23:30:00 -0400", "2026-07-02 02:00:00 -0400"),
      night("HKCategoryValueSleepAnalysisAsleepREM", "2026-07-02 02:00:00 -0400", "2026-07-02 06:45:00 -0400"),
    ]);
    expect(sleep[0].bedtimeHour).toBeCloseTo(23.5, 2);
    expect(sleep[0].wakeHour).toBeCloseTo(6.75, 2);
  });

  it("mesure une durée à travers un décalage horaire", () => {
    expect(
      minutesBetween("2026-07-01 23:00:00 -0400", "2026-07-02 07:00:00 -0400"),
    ).toBe(480);
  });

  it("lit l'heure locale sans la convertir en UTC", () => {
    // 22 h 19 à Montréal doit rester 22 h 19 : la ramener en UTC donnerait
    // 2 h 19 et déplacerait chaque coucher de quatre heures.
    expect(localHour("2026-01-10 22:19:00 -0500")).toBeCloseTo(22.317, 2);
  });
});
