import { describe, expect, it } from "vitest";

import { METRICS, METRIC_BY_KEY } from "@/lib/health-import/catalog";
import {
  ORIGIN_RANK,
  REGISTRY,
  entryFor,
  presentationOf,
  sourcesByTable,
} from "@/lib/metrics/registry";
import { requiredSeries } from "@/lib/rules/hypotheses";

describe("intégrité du registre", () => {
  it("ne déclare aucune clé en double", () => {
    const keys = REGISTRY.map((e) => e.key);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("ne laisse aucune cascade vide", () => {
    // Une clé sans source serait une mesure qu'on prétend connaître sans
    // savoir où la lire.
    for (const entry of REGISTRY) {
      expect(entry.sources.length, `${entry.key} n'a aucune source`).toBeGreaterThan(0);
    }
  });

  it("ne référence que des mesures existantes du catalogue", () => {
    // `health_daily.metric` a une clé étrangère vers `health_metric` : une clé
    // inventée ici ferait échouer la lecture en base.
    for (const entry of REGISTRY) {
      for (const source of entry.sources) {
        if (source.table === "health_daily") {
          expect(METRIC_BY_KEY.has(source.metric), `${source.metric} absent du catalogue`).toBe(
            true,
          );
        }
      }
      if (entry.catalog) {
        expect(METRIC_BY_KEY.has(entry.catalog), `${entry.catalog} absent du catalogue`).toBe(
          true,
        );
      }
    }
  });

  it("classe les sources de la plus fiable à la moins fiable", () => {
    // L'ordre EST la priorité : une source Apple ne peut pas précéder une
    // saisie manuelle, sinon la cascade rendrait l'inverse de ce qu'on annonce.
    for (const entry of REGISTRY) {
      const ranks = entry.sources.map((s) => ORIGIN_RANK[s.origin]);
      for (let i = 1; i < ranks.length; i++) {
        expect(ranks[i], `cascade de ${entry.key} désordonnée`).toBeGreaterThanOrEqual(
          ranks[i - 1],
        );
      }
    }
  });

  it("couvre toutes les mesures du catalogue", () => {
    // Une mesure importée mais absente du registre serait invisible à l'app.
    for (const metric of METRICS) {
      const served =
        entryFor(metric.key) != null ||
        REGISTRY.some((e) => e.catalog === metric.key);
      expect(served, `${metric.key} n'est servi par aucune entrée`).toBe(true);
    }
  });
});

describe("absorption des registres partiels", () => {
  it("sert toutes les clés que les anciennes correspondances utilisaient", () => {
    // Liste figée des clés que `CURATED_VITALS` et `CURATED_NUTRITION`
    // servaient avant d'être retirées. Elle est écrite ici plutôt qu'importée
    // pour ne pas dépendre du code qu'on vient de supprimer.
    const ANCIENNES = [
      "resting_hr", "hrv_sdnn", "steps", "bp_systolic", "bp_diastolic",
      "spo2", "respiratory_rate", "diet_water",
      "diet_energy", "diet_protein", "diet_carbs", "diet_fat",
    ];
    for (const catalogKey of ANCIENNES) {
      const served = REGISTRY.some((e) => e.key === catalogKey || e.catalog === catalogKey);
      expect(served, `${catalogKey} n'a pas d'équivalent au registre`).toBe(true);
    }
  });

  it("sert toutes les séries dont les hypothèses ont besoin", () => {
    for (const series of requiredSeries()) {
      if (series.source !== "metric") continue;
      const served = REGISTRY.some((e) => e.key === series.key || e.catalog === series.key);
      expect(served, `${series.key} manque au registre`).toBe(true);
    }
  });
});

describe("cascades explicites", () => {
  it("fait primer la balance manuelle sur l'agrégat importé pour le poids", () => {
    const entry = entryFor("weight_kg")!;
    expect(entry.sources[0]).toMatchObject({ table: "body_scan", origin: "manuel" });
    expect(entry.sources[1]).toMatchObject({ table: "health_daily", metric: "body_mass" });
  });

  it("ne fusionne jamais les deux mesures de variabilité cardiaque", () => {
    // Apple ne mesure que la SDNN ; la RMSSD vient d'ailleurs. Une clé unique
    // réintroduirait le défaut que la migration 20260805090000 a corrigé.
    const sdnn = entryFor("hrv_sdnn")!;
    const rmssd = entryFor("hrv_rmssd")!;
    expect(entryFor("hrv")).toBeNull();
    expect(sdnn.sources.some((s) => s.table === "health_daily")).toBe(true);
    expect(rmssd.sources.every((s) => s.table === "vitals_daily")).toBe(true);
  });

  it("fait de sleep_night la seule autorité sur le sommeil", () => {
    // `vitals_daily.sleep_total_min` portait onze siestes de 1 à 73 minutes,
    // absentes de la table faisant foi : les faire remonter fausserait la
    // moyenne nocturne.
    for (const key of ["sleep_total_min", "sleep_deep_min", "sleep_rem_min"]) {
      const entry = entryFor(key)!;
      expect(entry.sources).toHaveLength(1);
      expect(entry.sources[0].table).toBe("sleep_night");
    }
  });
});

describe("présentation", () => {
  it("emprunte libellé et unité au catalogue plutôt que de les redéclarer", () => {
    const p = presentationOf("weight_kg")!;
    expect(p.label).toBe(METRIC_BY_KEY.get("body_mass")!.label);
    expect(p.unit).toBe("kg");
  });

  it("porte ses propres libellés pour les clés hors catalogue", () => {
    expect(presentationOf("sleep_total_min")!.label).toBe("Durée de sommeil");
    expect(presentationOf("hrv_rmssd")!.unit).toBe("ms");
  });

  it("ne prétend rien sur une clé inconnue", () => {
    expect(presentationOf("clé_inventée")).toBeNull();
    expect(entryFor("clé_inventée")).toBeNull();
  });
});

describe("regroupement des lectures", () => {
  it("groupe les sources par table pour éviter une requête par clé", () => {
    const byTable = sourcesByTable(["weight_kg", "resting_hr", "sleep_total_min"]);
    expect([...byTable.keys()].sort()).toEqual([
      "body_scan",
      "health_daily",
      "sleep_night",
      "vitals_daily",
      "zozo_scan",
    ]);
    expect(byTable.get("health_daily")).toHaveLength(2);
  });

  it("ignore silencieusement une clé inconnue plutôt que d'échouer", () => {
    expect(sourcesByTable(["clé_inventée"]).size).toBe(0);
  });
});
