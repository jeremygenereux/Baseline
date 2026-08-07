import { describe, expect, it } from "vitest";

import { ORIGIN_LABEL } from "@/lib/metrics/registry";
import {
  civilDayOf,
  originBreakdown,
  originSentence,
  preferredDeviceName,
  refineOrigin,
  resolveSeries,
  type RawPoint,
} from "@/lib/metrics/resolve";

function point(over: Partial<RawPoint> = {}): RawPoint {
  return { day: "2026-08-01", value: 74.3, origin: "apple", rank: 1, ...over };
}

describe("cascade", () => {
  it("retient la source la mieux classée pour un même jour", () => {
    // Une pesée saisie à la main corrige sciemment ce que la balance a rapporté.
    const resolved = resolveSeries([
      point({ value: 74.3, origin: "apple", rank: 1 }),
      point({ value: 74.9, origin: "manuel", rank: 0 }),
    ]);
    expect(resolved).toHaveLength(1);
    expect(resolved[0].value).toBe(74.9);
    expect(resolved[0].origin).toBe("manuel");
  });

  it("prend la source suivante quand la prioritaire n'a rien ce jour-là", () => {
    const resolved = resolveSeries([
      point({ day: "2026-08-01", value: 74.9, origin: "manuel", rank: 0 }),
      point({ day: "2026-08-02", value: 74.1, origin: "apple", rank: 1 }),
    ]);
    expect(resolved.map((p) => p.origin)).toEqual(["manuel", "apple"]);
  });

  it("rend les jours dans l'ordre", () => {
    const resolved = resolveSeries([
      point({ day: "2026-08-03" }),
      point({ day: "2026-08-01" }),
      point({ day: "2026-08-02" }),
    ]);
    expect(resolved.map((p) => p.day)).toEqual(["2026-08-01", "2026-08-02", "2026-08-03"]);
  });

  it("écarte une valeur non finie plutôt que de la propager", () => {
    expect(resolveSeries([point({ value: Number.NaN })])).toHaveLength(0);
    expect(resolveSeries([point({ value: Number.POSITIVE_INFINITY })])).toHaveLength(0);
  });

  it("rend des points assignables à DayValue", () => {
    // `series.ts` et tout /sante en dépendent : `summarize`, `windowOf`.
    const [p] = resolveSeries([point()]);
    expect(p.day).toBe("2026-08-01");
    expect(p.value).toBe(74.3);
  });
});

describe("provenance réelle", () => {
  it("reconnaît Withings derrière une ligne déclarée Apple", () => {
    // `health_daily.sources` mélange les appareils : l'origine du registre
    // n'est qu'un plancher.
    expect(refineOrigin("apple", ["Withings Health Mate"])).toBe("withings");
    expect(refineOrigin("apple", ["Apple Watch de Jérémy"])).toBe("apple");
  });

  it("ne déclasse jamais une saisie manuelle", () => {
    expect(refineOrigin("manuel", ["Withings"])).toBe("manuel");
  });

  it("nomme l'appareil le plus fiable de la ligne", () => {
    expect(preferredDeviceName(["iPhone", "Withings Health Mate"])).toBe("Withings Health Mate");
    expect(preferredDeviceName(["iPhone", "Apple Watch de Jérémy"])).toBe("Apple Watch de Jérémy");
    expect(preferredDeviceName([])).toBeNull();
    expect(preferredDeviceName(undefined)).toBeNull();
  });
});

describe("composition d'une fenêtre", () => {
  const week = resolveSeries([
    ...Array.from({ length: 5 }, (_, i) => ({
      day: `2026-08-0${i + 1}`,
      value: 74,
      origin: "apple" as const,
      rank: 1,
      sources: ["Withings Health Mate"],
    })),
    ...Array.from({ length: 2 }, (_, i) => ({
      day: `2026-08-0${i + 6}`,
      value: 74,
      origin: "manuel" as const,
      rank: 0,
    })),
  ]);

  it("dit de quoi la moyenne est faite", () => {
    // Honnête au point et malhonnête à l'agrégat serait pire que rien : deux
    // appareils peuvent différer de 300 g d'écart systématique.
    const shares = originBreakdown(week);
    expect(shares).toEqual([
      { origin: "manuel", days: 2, pct: (2 / 7) * 100 },
      { origin: "withings", days: 5, pct: (5 / 7) * 100 },
    ]);
  });

  it("écrit la phrase seulement quand plusieurs origines se partagent la fenêtre", () => {
    expect(originSentence(originBreakdown(week), ORIGIN_LABEL)).toBe(
      "2 j saisi à la main, 5 j Withings",
    );
    const pure = resolveSeries([point({ origin: "apple", rank: 1 })]);
    expect(originSentence(originBreakdown(pure), ORIGIN_LABEL)).toBeNull();
  });

  it("ne prétend rien sur une fenêtre vide", () => {
    expect(originBreakdown([])).toEqual([]);
  });
});

describe("jour civil", () => {
  it("laisse une date nue intacte", () => {
    // La convertir la déplacerait : une `date` n'a pas d'heure.
    expect(civilDayOf("2026-08-01")).toBe("2026-08-01");
  });

  it("ramène une pesée du soir au bon jour local", () => {
    // 21 h 30 à Montréal, c'est déjà le lendemain en UTC. Lire l'un en UTC et
    // l'autre en local ferait choisir la mauvaise journée à la cascade.
    expect(civilDayOf("2026-08-02T01:30:00Z")).toBe("2026-08-01");
    expect(civilDayOf("2026-08-01T11:02:00Z")).toBe("2026-08-01");
  });
});
