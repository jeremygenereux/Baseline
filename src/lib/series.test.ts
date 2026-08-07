import { describe, expect, it } from "vitest";

import {
  MOVEMENT_THRESHOLD_PCT,
  bedtimeRegularityMin,
  formatHour,
  formatMinutes,
  meanBedtimeHour,
  summarize,
  windowOf,
  type DayValue,
} from "@/lib/series";

const TODAY = "2026-08-03";

function series(values: number[], endOn = TODAY): DayValue[] {
  const end = Date.parse(`${endOn}T00:00:00Z`);
  return values.map((value, i) => ({
    day: new Date(end - (values.length - 1 - i) * 86_400_000).toISOString().slice(0, 10),
    value,
  }));
}

describe("résumé d'une série quotidienne", () => {
  it("borne la fenêtre au bon nombre de jours", () => {
    const s = series([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(windowOf(s, TODAY, 7)).toHaveLength(7);
    expect(windowOf(s, TODAY, 7).map((p) => p.value)).toEqual([4, 5, 6, 7, 8, 9, 10]);
  });

  it("écarte les jours postérieurs à aujourd'hui", () => {
    // Une montre mal réglée peut écrire dans le futur : ces points ne doivent
    // pas entrer dans une moyenne « des 7 derniers jours ».
    const s = [...series([50, 52]), { day: "2026-09-01", value: 99 }];
    expect(windowOf(s, TODAY, 7).map((p) => p.value)).toEqual([50, 52]);
  });

  it("compare la moyenne 7 j à la moyenne 28 j", () => {
    const s = series([...Array(21).fill(50), ...Array(7).fill(60)]);
    const r = summarize(s, TODAY);
    expect(r.mean7).toBe(60);
    expect(r.mean28).toBeCloseTo(52.5, 5);
    expect(r.deltaPct).toBeCloseTo(14.29, 1);
    expect(r.direction).toBe("hausse");
  });

  it("n'annonce pas de tendance sous le seuil de bruit", () => {
    // Annoncer « en hausse » pour 0,4 % reviendrait à inventer un signal.
    const s = series([...Array(21).fill(50), ...Array(7).fill(50.2)]);
    const r = summarize(s, TODAY);
    expect(Math.abs(r.deltaPct!)).toBeLessThan(MOVEMENT_THRESHOLD_PCT);
    expect(r.direction).toBe("stable");
  });

  it("dit combien de jours sont réellement couverts", () => {
    const r = summarize(series([50, 51, 52]), TODAY);
    expect(r.coverage28).toBe(3);
    expect(r.latest!.value).toBe(52);
  });

  it("ne prétend rien sur une série vide", () => {
    const r = summarize([], TODAY);
    expect(r.latest).toBeNull();
    expect(r.mean7).toBeNull();
    expect(r.direction).toBe("stable");
  });
});

describe("régularité du coucher", () => {
  it("traite minuit comme une continuité, pas comme un saut de 24 h", () => {
    // 23 h 50 puis 0 h 10, c'est vingt minutes d'écart. Une moyenne naïve
    // donnerait 12 h du matin et un écart-type absurde.
    const hours = [23.833, 0.167, 23.833, 0.167];
    const sd = bedtimeRegularityMin(hours)!;
    expect(sd).toBeLessThan(25);
    expect(meanBedtimeHour(hours)).toBeCloseTo(0, 1);
  });

  it("mesure un coucher franchement irrégulier", () => {
    const sd = bedtimeRegularityMin([22, 1, 23.5, 2.5, 21])!;
    expect(sd).toBeGreaterThan(90);
  });

  it("ne conclut rien sur une seule nuit", () => {
    expect(bedtimeRegularityMin([23])).toBeNull();
  });
});

describe("mise en forme", () => {
  it("écrit les heures en clair", () => {
    expect(formatHour(23.5)).toBe("23 h 30");
    expect(formatHour(0.25)).toBe("00 h 15");
    expect(formatHour(null)).toBe("—");
  });

  it("arrondit sans produire « 22 h 60 »", () => {
    expect(formatHour(22.999)).toBe("23 h 00");
  });

  it("écrit les durées en heures et minutes", () => {
    expect(formatMinutes(450)).toBe("7 h 30");
    expect(formatMinutes(45)).toBe("45 min");
  });
});
