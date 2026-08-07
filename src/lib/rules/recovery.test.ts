import { describe, expect, it } from "vitest";

import {
  RECOVERY_PROTOCOL,
  bedtimeFor,
  countIssues,
  evaluateRecovery,
  type RecoveryContext,
  type RecoverySession,
} from "@/lib/rules/recovery";
import { ALERT_THRESHOLDS } from "@/lib/rules/alerts";

const EMPTY: RecoverySession = {
  saunaAt: null,
  saunaMin: null,
  saunaTempC: null,
  spaAt: null,
  spaMin: null,
  spaTempC: null,
  pbmAt: null,
  pbmMin: null,
  hypervoltAt: null,
  hypervoltMin: null,
  mobilityMin: null,
};

const CTX: RecoveryContext = {
  lastResistanceEndAt: "2026-08-03T18:00:00-04:00",
  habitualBedtime: "23:00",
};

const idsOf = (s: RecoverySession, c: RecoveryContext = CTX) =>
  evaluateRecovery(s, c).map((f) => f.id);

const find = (s: RecoverySession, id: string, c: RecoveryContext = CTX) =>
  evaluateRecovery(s, c).find((f) => f.id === id);

describe("protocole de récupération (§4.2)", () => {
  it("ne dit rien d'une modalité absente", () => {
    expect(evaluateRecovery(EMPTY, CTX)).toEqual([]);
  });

  it("partage ses seuils avec le moteur d'alertes", () => {
    // Un seul endroit où changer la fenêtre et le seuil de température.
    expect(RECOVERY_PROTOCOL.SAUNA_CONFLICT_WINDOW_H).toBe(
      ALERT_THRESHOLDS.SAUNA_CONFLICT_WINDOW_H,
    );
    expect(RECOVERY_PROTOCOL.SPA_MIN_TEMP_C).toBe(ALERT_THRESHOLDS.SPA_MIN_TEMP_C);
  });

  it("signale un sauna dans les 4 h suivant la résistance", () => {
    const f = find({ ...EMPTY, saunaAt: "2026-08-03T20:00:00-04:00" }, "SAUNA_CONFLICT")!;
    expect(f.severity).toBe("amber");
    expect(f.detail).toContain("2,0 h après");
  });

  it("valide un sauna décalé au-delà de la fenêtre", () => {
    const f = find({ ...EMPTY, saunaAt: "2026-08-03T23:00:00-04:00" }, "SAUNA_TIMING")!;
    expect(f.severity).toBe("ok");
  });

  it("ne juge pas le sauna sans séance de résistance à comparer", () => {
    const ids = idsOf({ ...EMPTY, saunaAt: "2026-08-03T20:00:00-04:00" }, {
      ...CTX,
      lastResistanceEndAt: null,
    });
    expect(ids).not.toContain("SAUNA_CONFLICT");
    expect(ids).not.toContain("SAUNA_TIMING");
  });

  it("détecte l'ordre inversé entre lumière rouge et spa", () => {
    const f = find(
      {
        ...EMPTY,
        spaAt: "2026-08-03T20:45:00-04:00",
        pbmAt: "2026-08-03T21:30:00-04:00",
      },
      "PBM_ORDER",
    )!;
    expect(f.severity).toBe("info");
    expect(f.detail).toContain("Inverser");
  });

  it("exige 45 min entre la lumière rouge et le spa", () => {
    const tooClose = find(
      {
        ...EMPTY,
        pbmAt: "2026-08-03T20:30:00-04:00",
        spaAt: "2026-08-03T20:50:00-04:00",
      },
      "PBM_GAP",
    )!;
    expect(tooClose.detail).toContain("20 min");

    const ok = find(
      {
        ...EMPTY,
        pbmAt: "2026-08-03T20:00:00-04:00",
        spaAt: "2026-08-03T21:00:00-04:00",
      },
      "PBM_ORDER",
    )!;
    expect(ok.severity).toBe("ok");
  });

  it("juge la température du spa au seuil de 39 °C", () => {
    expect(find({ ...EMPTY, spaTempC: 38.5 }, "SPA_TEMP")!.severity).toBe("info");
    expect(find({ ...EMPTY, spaTempC: 39 }, "SPA_TEMP")!.severity).toBe("ok");
    expect(find({ ...EMPTY, spaTempC: 40 }, "SPA_TEMP")!.severity).toBe("ok");
  });

  it("juge la durée du spa contre la fenêtre 15-20 min", () => {
    expect(find({ ...EMPTY, spaMin: 10 }, "SPA_DURATION")!.title).toContain("écourté");
    expect(find({ ...EMPTY, spaMin: 30 }, "SPA_DURATION")!.title).toContain("prolongé");
    expect(find({ ...EMPTY, spaMin: 18 }, "SPA_DURATION")).toBeUndefined();
  });

  it("situe le spa par rapport au coucher habituel", () => {
    // Coucher à 23 h : un spa à 21 h 30 tombe à 1,5 h avant.
    const ok = find({ ...EMPTY, spaAt: "2026-08-03T21:30:00-04:00" }, "SPA_BEDTIME")!;
    expect(ok.severity).toBe("ok");
    expect(ok.detail).toContain("1,5 h");

    const late = find({ ...EMPTY, spaAt: "2026-08-03T22:40:00-04:00" }, "SPA_BEDTIME")!;
    expect(late.title).toContain("trop près");
  });

  it("place un coucher après minuit au lendemain", () => {
    const bed = bedtimeFor("2026-08-03T22:00:00-04:00", "00:30")!;
    expect(bed.slice(0, 10)).toBe("2026-08-04");
  });

  it("ne juge pas le placement sans heure de coucher connue", () => {
    const ids = idsOf({ ...EMPTY, spaAt: "2026-08-03T22:40:00-04:00" }, {
      ...CTX,
      habitualBedtime: null,
    });
    expect(ids).not.toContain("SPA_BEDTIME");
  });

  it("compte les constats bloquants, pas les informatifs", () => {
    const findings = evaluateRecovery(
      {
        ...EMPTY,
        saunaAt: "2026-08-03T20:00:00-04:00", // amber
        spaTempC: 37, // info
        spaMin: 10, // info
      },
      CTX,
    );
    expect(countIssues(findings)).toBe(1);
  });

  it("reproduit une soirée conforme au protocole du §4.2", () => {
    const findings = evaluateRecovery(
      {
        ...EMPTY,
        pbmAt: "2026-08-03T20:00:00-04:00",
        pbmMin: 10,
        spaAt: "2026-08-03T21:00:00-04:00",
        spaMin: 18,
        spaTempC: 40,
        saunaAt: "2026-08-04T01:00:00-04:00", // 7 h après la résistance
      },
      CTX,
    );
    expect(countIssues(findings)).toBe(0);
    expect(findings.every((f) => f.severity === "ok")).toBe(true);
  });
});
