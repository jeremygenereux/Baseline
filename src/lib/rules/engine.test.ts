import { describe, expect, it } from "vitest";
import {
  asymmetryPct,
  bandFor,
  computeHri,
  decomposeVo2max,
  evaluateAlerts,
  rollingMax,
  rollingMean,
  scoreAerobic,
  scoreGroin,
  scoreNeuro,
  scoreRecovery,
  scoreStrength,
  type AlertContext,
  type HriInputs,
} from "@/lib/rules/engine";
import { CPET_2024_12_03, LEGER_2026_08_01 } from "@/lib/fixtures/reference-2026-08";

const round1 = (n: number) => Number(n.toFixed(1));

// ═══════════════════════════════════════════════════════════════
// §4.3 — décomposition du VO₂max, critère d'acceptation §11
// ═══════════════════════════════════════════════════════════════

describe("§4.3 décomposition du VO₂max", () => {
  const d = decomposeVo2max(CPET_2024_12_03, LEGER_2026_08_01, {
    from: "CPET 2024-12-03",
    to: "Léger 2026-08-01",
  })!;

  it("montre −19,3 % en relatif — ce que montre un tracker naïf", () => {
    expect(round1(d.relDeltaPct)).toBe(-19.3);
  });

  it("montre −3,6 % en absolu — la réalité physiologique", () => {
    expect(round1(d.absDeltaPct)).toBe(-3.6);
  });

  it("isole l'effet du poids : Δ relatif = Δ absolu + effet du poids", () => {
    expect(d.relDeltaPct).toBeCloseTo(d.absDeltaPct + d.weightEffectPct, 10);
    expect(round1(d.weightEffectPct)).toBe(-15.6);
    expect(round1(d.weightDeltaPct)).toBe(19.3); // 62,3 → 74,3 kg
  });

  it("garde l'absolu mesuré au labo plutôt qu'un produit arrondi", () => {
    expect(d.from.abs).toBe(2969); // et non 2972 = round(47,7 × 62,3)
    expect(CPET_2024_12_03.vo2maxAbs).toBe(2972); // ce que rend la colonne générée
    expect(d.to.abs).toBe(2861); // round(38,5 × 74,3), pas de mesure directe
  });

  it("retomberait à −3,7 % si on lisait la colonne générée du CPET", () => {
    const naive = decomposeVo2max(
      { ...CPET_2024_12_03, vo2maxAbsMeasured: null },
      LEGER_2026_08_01,
    )!;
    expect(round1(naive.absDeltaPct)).toBe(-3.7);
  });
});

// ═══════════════════════════════════════════════════════════════
// §4.1 — HRI
// ═══════════════════════════════════════════════════════════════

const HRI_OK: HriInputs = {
  today: "2026-08-02",
  groin: { measuredOn: "2026-08-01", isValid: true, ratioLeft: 0.96, ratioRight: 0.98 },
  neuro: { measuredOn: "2026-08-01", isValid: true, currentCm: 42, max28dCm: 42 },
  strength: { measuredOn: "2026-08-01", isValid: true, currentPeakN: 1500, mean28dN: 1500 },
  aerobic: { measuredOn: "2026-07-20", isValid: true, vo2maxRel: 45 },
  recovery: {
    measuredOn: "2026-08-02",
    isValid: true,
    hrv7: 50,
    hrv28: 50,
    rhrToday: 58,
    rhrBaseline: 58,
  },
};

describe("§4.1 barèmes des composantes", () => {
  it("adducteurs : 30 au-dessus de 0,95, 0 sous 0,80, interpolation entre", () => {
    expect(scoreGroin(0.95)).toBe(30);
    expect(scoreGroin(1.1)).toBe(30);
    expect(scoreGroin(0.79)).toBe(0);
    expect(scoreGroin(0.875)).toBeCloseTo(22.5, 6); // milieu de bande
  });

  it("neuromusculaire : 25 à parité, 15 à 0,95", () => {
    expect(scoreNeuro(1)).toBe(25);
    expect(scoreNeuro(0.95)).toBe(15);
    expect(scoreNeuro(0.975)).toBeCloseTo(20, 6);
    expect(scoreNeuro(0.9)).toBeCloseTo(7.5, 6);
    expect(scoreNeuro(0.8)).toBe(0);
  });

  it("force max : mêmes paliers, ramenés sur 15", () => {
    expect(scoreStrength(1)).toBe(15);
    expect(scoreStrength(0.95)).toBeCloseTo(9, 6);
  });

  it("aérobie : VO₂max relatif ÷ 45, plafonné à 15", () => {
    expect(scoreAerobic(45)).toBe(15);
    expect(scoreAerobic(60)).toBe(15);
    expect(scoreAerobic(38.5)).toBeCloseTo(12.83, 2);
  });

  it("récupération : (VFC 7 j ÷ 28 j) × 10, + 5 si FC repos ≤ baseline + 2", () => {
    expect(scoreRecovery(50, 50, 58, 58)).toBe(15);
    expect(scoreRecovery(50, 50, 62, 58)).toBe(10);
    expect(scoreRecovery(40, 50, 62, 58)).toBeCloseTo(8, 6);
  });

  it("bandes : ≥85 Prêt · 70-84 En construction · 55-69 Attention · <55 Non prêt", () => {
    expect(bandFor(85)).toBe("Prêt");
    expect(bandFor(84)).toBe("En construction");
    expect(bandFor(70)).toBe("En construction");
    expect(bandFor(69)).toBe("Attention");
    expect(bandFor(54)).toBe("Non prêt");
  });
});

describe("§4.1 assemblage du HRI", () => {
  it("somme les cinq composantes quand tout est mesuré et valide", () => {
    const r = computeHri(HRI_OK);
    expect(r.score).toBe(100);
    expect(r.band).toBe("Prêt");
    expect(r.components).toHaveLength(5);
    expect(r.neutralized).toEqual([]);
  });

  it("expose la décomposition sans clic — chaque composante porte son score", () => {
    const r = computeHri(HRI_OK);
    expect(r.components.map((c) => c.key)).toEqual([
      "groin",
      "neuro",
      "strength",
      "aerobic",
      "recovery",
    ]);
    expect(r.components.every((c) => c.score !== null && c.detail.length > 0)).toBe(true);
  });

  it("n'affiche jamais un score dont une composante est manquante", () => {
    const r = computeHri({
      ...HRI_OK,
      groin: { measuredOn: null, isValid: true, ratioLeft: null, ratioRight: null },
    });
    expect(r.score).toBeNull();
    expect(r.band).toBeNull();
    expect(r.display).toBe("— (données insuffisantes)");
    expect(r.neutralized).toEqual(["groin"]);
  });

  it("neutralise une composante alimentée par une mesure invalide", () => {
    const r = computeHri({
      ...HRI_OK,
      strength: { ...HRI_OK.strength, isValid: false },
    });
    expect(r.score).toBeNull();
    expect(r.components.find((c) => c.key === "strength")!.status).toBe("invalid");
  });

  it("neutralise une mesure périmée de plus de 21 jours", () => {
    const stale = computeHri({
      ...HRI_OK,
      aerobic: { measuredOn: "2026-07-11", isValid: true, vo2maxRel: 45 }, // 22 j
    });
    expect(stale.score).toBeNull();
    expect(stale.components.find((c) => c.key === "aerobic")!.status).toBe("stale");

    const fresh = computeHri({
      ...HRI_OK,
      aerobic: { measuredOn: "2026-07-12", isValid: true, vo2maxRel: 45 }, // 21 j
    });
    expect(fresh.score).toBe(100);
  });

  it("un ratio adducteurs sous 0,80 donne 0 point mais laisse le HRI calculable", () => {
    const r = computeHri({
      ...HRI_OK,
      groin: { measuredOn: "2026-08-01", isValid: true, ratioLeft: 0.72, ratioRight: 0.78 },
    });
    expect(r.components.find((c) => c.key === "groin")!.score).toBe(0);
    expect(r.score).toBe(70);
    expect(r.band).toBe("En construction");
  });
});

// ═══════════════════════════════════════════════════════════════
// §4.2 — les 12 règles d'alerte
// ═══════════════════════════════════════════════════════════════

const CTX_QUIET: AlertContext = {
  today: "2026-08-02",
  groinRatioLeft: 0.98,
  groinRatioRight: 0.97,
  kneeAsymmetryPct: 4,
  imtpPeakN: 1500,
  imtpMean21dN: 1500,
  cmjCurrentCm: 42,
  cmjMax28dCm: 42,
  rhrRecent: [57, 58],
  rhrBaseline: 58,
  hrvToday: 50,
  hrv7: 50,
  hrv28: 50,
  illnessWithin7d: false,
  weight7dKg: 74.3,
  weightTargetMinKg: 73,
  weightTargetMaxKg: 76,
  protein7dGPerKg: 1.9,
  lastResistanceEndAt: null,
  saunaAt: null,
  spaAt: null,
  pbmAt: null,
  spaTempC: 40,
};

const ids = (ctx: AlertContext) => evaluateAlerts(ctx).map((a) => a.ruleId);

describe("§4.2 règles d'alerte", () => {
  it("reste silencieux quand tout est dans les clous", () => {
    expect(evaluateAlerts(CTX_QUIET)).toEqual([]);
  });

  it("GROIN_RATIO : rouge sous 0,80 sur une jambe, avec la référence Tyler 2001", () => {
    const [a] = evaluateAlerts({ ...CTX_QUIET, groinRatioLeft: 0.76 });
    expect(a.ruleId).toBe("GROIN_RATIO");
    expect(a.severity).toBe("red");
    expect(a.body).toContain("~17× supérieur");
    expect(a.sourceRef).toBe("Tyler et coll., 2001, Am J Sports Med");
  });

  it("KNEE_ASYM : au-delà de 15 % d'écart", () => {
    expect(ids({ ...CTX_QUIET, kneeAsymmetryPct: 15 })).not.toContain("KNEE_ASYM");
    expect(ids({ ...CTX_QUIET, kneeAsymmetryPct: 23 })).toContain("KNEE_ASYM");
  });

  it("STRENGTH_DROP : pic IMTP sous 85 % de la moyenne 21 j", () => {
    const [a] = evaluateAlerts({ ...CTX_QUIET, imtpPeakN: 1200 }); // 80 %
    expect(a.ruleId).toBe("STRENGTH_DROP");
    expect(a.body).toContain("20,0 %");
    expect(a.body).toContain("volume −30 %");
  });

  it("CMJ_DROP : sous 95 % du max 28 j", () => {
    // 42 × 0,95 = 39,9 exactement : le seuil lui-même passe.
    expect(ids({ ...CTX_QUIET, cmjCurrentCm: 39.9 })).not.toContain("CMJ_DROP");
    expect(ids({ ...CTX_QUIET, cmjCurrentCm: 39.8 })).toContain("CMJ_DROP");
    // La chute de CMJ ne doit pas contaminer la règle de force.
    expect(ids({ ...CTX_QUIET, cmjCurrentCm: 39.8 })).not.toContain("STRENGTH_DROP");
  });

  it("RHR_ELEVATED : baseline + 5 sur deux jours consécutifs", () => {
    expect(ids({ ...CTX_QUIET, rhrRecent: [64, 62] })).not.toContain("RHR_ELEVATED");
    const [a] = evaluateAlerts({ ...CTX_QUIET, rhrRecent: [64, 67.5] });
    expect(a.ruleId).toBe("RHR_ELEVATED");
    expect(a.body).toContain("67,5");
  });

  it("HRV_SUPPRESSED : moyenne 7 j sous 80 % de la moyenne 28 j", () => {
    expect(ids({ ...CTX_QUIET, hrv7: 40 })).not.toContain("HRV_SUPPRESSED"); // 80 % pile
    expect(ids({ ...CTX_QUIET, hrv7: 39 })).toContain("HRV_SUPPRESSED");
  });

  it("HRV_REBOUND : pic isolé, mais seulement après une maladie récente", () => {
    expect(ids({ ...CTX_QUIET, hrvToday: 80 })).not.toContain("HRV_REBOUND");
    const [a] = evaluateAlerts({
      ...CTX_QUIET,
      hrvToday: 80,
      illnessWithin7d: true,
    });
    expect(a.ruleId).toBe("HRV_REBOUND");
    expect(a.severity).toBe("info");
    expect(a.body).toContain("Ne pas traiter comme un feu vert");
  });

  it("WEIGHT_DRIFT : tendance 7 j hors du couloir cible", () => {
    const [a] = evaluateAlerts({ ...CTX_QUIET, weight7dKg: 77.1 });
    expect(a.ruleId).toBe("WEIGHT_DRIFT");
    // L'unité figure une fois, à la fin du couloir — et suit la préférence
    // d'affichage quand le contexte fournit un formateur.
    expect(a.body).toBe("Poids à 77,1 kg. Couloir cible : 73,0 – 76,0 kg.");
  });

  it("PROTEIN_LOW : moyenne 7 j sous 1,6 g/kg", () => {
    const [a] = evaluateAlerts({ ...CTX_QUIET, protein7dGPerKg: 1.35 });
    expect(a.ruleId).toBe("PROTEIN_LOW");
    expect(a.body).toContain("1,62 g/kg (Morton et coll., 2018)");
  });

  it("SAUNA_CONFLICT : sauna dans les 0-4 h après une séance de résistance", () => {
    const base = { ...CTX_QUIET, lastResistanceEndAt: "2026-08-02T18:00:00-04:00" };
    expect(ids({ ...base, saunaAt: "2026-08-02T20:00:00-04:00" })).toContain(
      "SAUNA_CONFLICT",
    );
    expect(ids({ ...base, saunaAt: "2026-08-02T23:00:00-04:00" })).not.toContain(
      "SAUNA_CONFLICT",
    );
    // Sauna avant la séance : hors fenêtre.
    expect(ids({ ...base, saunaAt: "2026-08-02T15:00:00-04:00" })).not.toContain(
      "SAUNA_CONFLICT",
    );
  });

  it("PBM_ORDER : PBM enregistré après le spa le même soir", () => {
    const [a] = evaluateAlerts({
      ...CTX_QUIET,
      spaAt: "2026-08-02T20:45:00-04:00",
      pbmAt: "2026-08-02T21:30:00-04:00",
    });
    expect(a.ruleId).toBe("PBM_ORDER");
    expect(a.body).toContain("lumière rouge d'abord");
  });

  it("SPA_TEMP : spa sous 39 °C", () => {
    expect(ids({ ...CTX_QUIET, spaTempC: 39 })).not.toContain("SPA_TEMP");
    expect(ids({ ...CTX_QUIET, spaTempC: 37.5 })).toContain("SPA_TEMP");
  });

  it("trie les alertes actives par sévérité", () => {
    const out = evaluateAlerts({
      ...CTX_QUIET,
      spaTempC: 37.5, // info
      groinRatioLeft: 0.7, // red
      cmjCurrentCm: 38, // amber
    });
    expect(out.map((a) => a.severity)).toEqual(["red", "amber", "info"]);
  });

  it("ne rend rien quand la donnée manque — un silence n'est pas un feu vert", () => {
    const blind: AlertContext = {
      ...CTX_QUIET,
      groinRatioLeft: null,
      groinRatioRight: null,
      kneeAsymmetryPct: null,
      imtpPeakN: null,
      cmjCurrentCm: null,
      rhrRecent: [],
      hrvToday: null,
      hrv7: null,
      hrv28: null,
      weight7dKg: null,
      protein7dGPerKg: null,
      spaTempC: null,
    };
    expect(evaluateAlerts(blind)).toEqual([]);
  });
});

// ═══════════════════════════════════════════════════════════════
// Agrégations
// ═══════════════════════════════════════════════════════════════

describe("agrégations glissantes", () => {
  const series = [
    { measuredOn: "2026-08-01", value: 100 },
    { measuredOn: "2026-07-20", value: 200 },
    { measuredOn: "2026-06-01", value: 300 }, // hors fenêtre 28 j
  ];

  it("moyenne et max sur la fenêtre demandée", () => {
    expect(rollingMean(series, "2026-08-02", 28)).toBe(150);
    expect(rollingMax(series, "2026-08-02", 28)).toBe(200);
    expect(rollingMean(series, "2026-08-02", 7)).toBe(100);
  });

  it("exclut les mesures invalides de toute moyenne (§5)", () => {
    const withInvalid = [
      { measuredOn: "2026-08-01", value: 100, isValid: true },
      { measuredOn: "2026-08-01", value: 999, isValid: false },
    ];
    expect(rollingMean(withInvalid, "2026-08-02", 28)).toBe(100);
  });

  it("rend null plutôt que 0 quand la fenêtre est vide", () => {
    expect(rollingMean([], "2026-08-02", 28)).toBeNull();
    expect(rollingMax([], "2026-08-02", 28)).toBeNull();
  });

  it("asymétrie rapportée au côté le plus fort", () => {
    // Cas du 1er août : 255 N à gauche, 333 N à droite.
    expect(asymmetryPct(255, 333)).toBeCloseTo(23.42, 2);
    expect(asymmetryPct(100, 100)).toBe(0);
  });
});
