import { describe, expect, it } from "vitest";

import { METRICS } from "@/lib/health-import/catalog";
import { REGISTRY, entryFor } from "@/lib/metrics/registry";
import { HYPOTHESES } from "@/lib/rules/hypotheses";
import {
  ROUTE_REDIRECTS,
  SYSTEMS,
  metricsOf,
  systemFor,
  systemOfMetric,
} from "@/lib/systems";

describe("découpage en systèmes", () => {
  it("place chaque mesure dans un système et un seul", () => {
    // La voir à deux endroits ferait douter de laquelle est la bonne — c'est
    // le défaut qu'on vient de corriger côté données.
    const seen = new Map<string, string>();
    for (const system of SYSTEMS) {
      for (const key of metricsOf(system.key)) {
        expect(seen.has(key), `${key} apparaît aussi dans ${seen.get(key)}`).toBe(false);
        seen.set(key, system.key);
      }
    }
  });

  it("ne laisse aucune mesure du catalogue sans système", () => {
    for (const metric of METRICS) {
      const logical = REGISTRY.find((e) => e.catalog === metric.key)?.key ?? metric.key;
      expect(systemOfMetric(logical), `${metric.key} orpheline`).not.toBeNull();
    }
  });

  it("ne référence que des clés que le registre sait lire", () => {
    for (const system of SYSTEMS) {
      for (const key of metricsOf(system.key)) {
        expect(entryFor(key), `${key} absente du registre`).not.toBeNull();
      }
    }
  });

  it("répartit toutes les familles d'hypothèses", () => {
    // Une famille sans système serait une corrélation calculée que personne
    // ne voit jamais.
    const placed = new Set(SYSTEMS.flatMap((s) => s.families));
    for (const h of HYPOTHESES) {
      expect(placed.has(h.family), `famille ${h.family} sans système`).toBe(true);
    }
  });

  it("n'attribue pas la même famille à deux systèmes", () => {
    const all = SYSTEMS.flatMap((s) => s.families);
    expect(new Set(all).size).toBe(all.length);
  });
});

describe("systèmes eux-mêmes", () => {
  it("porte une question, pas seulement une étiquette", () => {
    for (const s of SYSTEMS) {
      expect(s.question.length).toBeGreaterThan(10);
      expect(s.sections.length).toBeGreaterThan(0);
    }
  });

  it("range le sommeil et son environnement ensemble", () => {
    // La lumière du jour agit sur le rythme circadien, pas sur autre chose.
    const sommeil = metricsOf("sommeil");
    expect(sommeil).toContain("sleep_total_min");
    expect(sommeil).toContain("daylight_time");
    expect(sommeil).toContain("wrist_temp");
  });

  it("range la respiration avec le cardio", () => {
    expect(metricsOf("cardio")).toContain("spo2");
    expect(metricsOf("cardio")).toContain("hrv_rmssd");
  });

  it("emploie la clé logique, pas celle du catalogue", () => {
    // Le registre renomme `body_mass` en `weight_kg` : afficher les deux
    // montrerait deux fois le même poids.
    expect(metricsOf("corps")).toContain("weight_kg");
    expect(metricsOf("corps")).not.toContain("body_mass");
  });

  it("ne connaît pas de système inventé", () => {
    expect(systemFor("peau")).toBeNull();
  });
});

describe("anciennes routes", () => {
  it("redirige plutôt que de laisser tomber un signet", () => {
    expect(ROUTE_REDIRECTS["/sante"]).toBe("/cardio");
    expect(ROUTE_REDIRECTS["/aerobie"]).toBe("/cardio#capacite");
    expect(ROUTE_REDIRECTS["/force"]).toBe("/entrainement#force");
  });

  it("laisse /hockey vivre : il a ses propres sous-routes", () => {
    expect(ROUTE_REDIRECTS["/hockey"]).toBeUndefined();
  });

  it("ne redirige jamais vers une route elle-même redirigée", () => {
    for (const target of Object.values(ROUTE_REDIRECTS)) {
      const route = target.split("#")[0];
      expect(ROUTE_REDIRECTS[route], `${route} est une cible ET une source`).toBeUndefined();
    }
  });
});
