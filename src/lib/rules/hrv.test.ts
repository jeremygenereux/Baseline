import { describe, expect, it } from "vitest";

import { chooseHrvSeries, hrvBasisNote, type HrvDay } from "@/lib/rules/hrv";

function day(measuredOn: string, rmssd: number | null, sdnn: number | null): HrvDay {
  return { measuredOn, rmssd, sdnn };
}

describe("choix de la métrique de VFC", () => {
  it("retient la RMSSD quand elle est seule", () => {
    const s = chooseHrvSeries([day("2026-08-01", 62, null), day("2026-08-02", 58, null)]);
    expect(s.metric).toBe("rmssd");
    expect(s.values.map((v) => v.value)).toEqual([62, 58]);
  });

  it("retombe sur la SDNN quand Apple est la seule source", () => {
    // Le cas d'un import Apple Santé sans bague : sans cette bascule, la
    // composante récupération du HRI resterait muette alors que la donnée est là.
    const s = chooseHrvSeries([day("2026-08-01", null, 71), day("2026-08-02", null, 68)]);
    expect(s.metric).toBe("sdnn");
    expect(s.values.map((v) => v.value)).toEqual([71, 68]);
  });

  it("ne mélange jamais les deux dans une même série", () => {
    // Une moyenne mêlant RMSSD et SDNN n'aurait aucun sens physiologique.
    const s = chooseHrvSeries([
      day("2026-08-01", 62, 71),
      day("2026-08-02", 58, 68),
      day("2026-08-03", null, 70),
    ]);
    expect(s.metric).toBe("sdnn"); // 3 jours de SDNN contre 2 de RMSSD
    expect(s.values.map((v) => v.value)).toEqual([71, 68, 70]);
  });

  it("tranche en faveur de la RMSSD à couverture égale", () => {
    const s = chooseHrvSeries([day("2026-08-01", 62, 71), day("2026-08-02", 58, 68)]);
    expect(s.metric).toBe("rmssd");
  });

  it("ne prétend rien quand il n'y a rien", () => {
    const s = chooseHrvSeries([day("2026-08-01", null, null)]);
    expect(s.metric).toBeNull();
    expect(s.values).toEqual([]);
  });

  it("annonce la métrique écartée plutôt que de la taire", () => {
    const s = chooseHrvSeries([
      day("2026-08-01", 62, 71),
      day("2026-08-02", null, 68),
      day("2026-08-03", null, 70),
    ]);
    const note = hrvBasisNote(s)!;
    expect(note).toContain("SDNN");
    expect(note).toContain("1 j de RMSSD écartés");
  });

  it("reste silencieux quand une seule métrique existe", () => {
    const s = chooseHrvSeries([day("2026-08-01", 62, null)]);
    expect(hrvBasisNote(s)).toBeNull();
  });
});
