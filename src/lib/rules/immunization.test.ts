import { describe, expect, it } from "vitest";

import {
  DUE_SOON_DAYS,
  activePrescriptions,
  countDue,
  groupIntoEpisodes,
  summarizeImmunizations,
  type DoseRecord,
} from "@/lib/rules/immunization";

const TODAY = "2026-08-04";

function dose(over: Partial<DoseRecord> = {}): DoseRecord {
  return {
    antigen: "dcat",
    antigenLabel: "Diphtérie, coqueluche, tétanos",
    administeredOn: "2017-03-23",
    kind: "vaccine",
    ...over,
  };
}

describe("état du carnet de vaccination", () => {
  it("calcule l'échéance du rappel dcaT à dix ans", () => {
    const [state] = summarizeImmunizations([dose()], TODAY);
    expect(state.lastOn).toBe("2017-03-23");
    expect(state.nextDueOn).toBe("2027-03-23");
    expect(state.status).toBe("à jour");
  });

  it("annonce « bientôt dû » dans les six mois", () => {
    // Rappel dû le 2027-03-23 : on se place 100 jours avant.
    const [state] = summarizeImmunizations([dose()], "2026-12-13");
    expect(state.daysUntilDue).toBeLessThanOrEqual(DUE_SOON_DAYS);
    expect(state.status).toBe("bientôt dû");
  });

  it("annonce « en retard » après l'échéance", () => {
    const [state] = summarizeImmunizations([dose()], "2027-06-01");
    expect(state.status).toBe("en retard");
    expect(state.daysUntilDue!).toBeLessThan(0);
  });

  it("compte les doses reçues, pas les lignes du carnet", () => {
    const [state] = summarizeImmunizations(
      [
        dose({ administeredOn: "2002-10-29" }),
        dose({ administeredOn: "2007-05-31" }),
        dose({ administeredOn: "2017-03-23" }),
      ],
      TODAY,
    );
    expect(state.doses).toBe(3);
    expect(state.lastOn).toBe("2017-03-23"); // la plus récente, pas la dernière saisie
  });

  it("distingue « sans rappel » de « à jour »", () => {
    // Ne pas savoir n'est pas la même chose que savoir que tout va bien.
    const [state] = summarizeImmunizations(
      [dose({ antigen: "mmr", antigenLabel: "Rougeole, rubéole, oreillons" })],
      TODAY,
    );
    expect(state.status).toBe("sans rappel");
    expect(state.nextDueOn).toBeNull();
  });

  it("retient l'immunité naturelle sans la compter comme une dose", () => {
    const [state] = summarizeImmunizations(
      [
        dose({
          antigen: "varicella",
          antigenLabel: "Varicelle",
          kind: "natural",
          administeredOn: null,
        }),
      ],
      TODAY,
    );
    expect(state.natural).toBe(true);
    expect(state.doses).toBe(0);
  });

  it("remonte les retards en tête", () => {
    const states = summarizeImmunizations(
      [
        dose({ antigen: "mmr", antigenLabel: "RRO" }),
        dose({ antigen: "dcat", administeredOn: "2010-01-01" }), // en retard
      ],
      TODAY,
    );
    expect(states[0].status).toBe("en retard");
    expect(countDue(states)).toBe(1);
  });

  it("ne fixe pas d'échéance quand la recommandation varie", () => {
    const [state] = summarizeImmunizations(
      [dose({ antigen: "covid19", antigenLabel: "COVID-19", administeredOn: "2022-01-19" })],
      TODAY,
    );
    expect(state.nextDueOn).toBeNull();
    expect(state.note).toContain("varie");
  });
});

describe("historique des médicaments", () => {
  const may2022 = [
    { drug: "Amoxicilline", category: "Antibiotiques", prescribedOn: "2022-05-10", status: "dispensed" },
    { drug: "Ibuprofène", category: "Analgésiques", prescribedOn: "2022-05-10", status: "dispensed" },
    { drug: "Acétaminophène", category: "Analgésiques", prescribedOn: "2022-05-10", status: "dispensed" },
    { drug: "Hydromorphone", category: "Analgésiques", prescribedOn: "2022-05-10", status: "dispensed" },
  ];

  it("regroupe les ordonnances d'une même journée en un épisode", () => {
    const episodes = groupIntoEpisodes(may2022);
    expect(episodes).toHaveLength(1);
    expect(episodes[0].items).toHaveLength(4);
    expect(episodes[0].date).toBe("2022-05-10");
  });

  it("sépare deux épisodes distants", () => {
    const episodes = groupIntoEpisodes([
      ...may2022,
      { drug: "Naproxen", category: "Analgésiques", prescribedOn: "2022-09-20", status: "dispensed" },
    ]);
    expect(episodes).toHaveLength(2);
    expect(episodes[0].date).toBe("2022-09-20"); // le plus récent d'abord
  });

  it("ne présente jamais une ordonnance passée comme un traitement en cours", () => {
    // Un opioïde prescrit en 2022 affiché comme « actuel » serait faux, et
    // dangereux si quelqu'un lisait le dossier en urgence.
    expect(activePrescriptions(may2022)).toEqual([]);

    const current = [
      { drug: "Vitamine D", category: null, prescribedOn: "2026-01-01", status: "active" },
    ];
    expect(activePrescriptions(current)).toHaveLength(1);
    expect(activePrescriptions([{ ...current[0], stoppedOn: "2026-06-01" }])).toEqual([]);
  });

  it("ignore les ordonnances sans date pour le regroupement", () => {
    const episodes = groupIntoEpisodes([
      { drug: "Novamoxin", category: "Antibiotiques", prescribedOn: null, status: "not_dispensed" },
      ...may2022,
    ]);
    expect(episodes).toHaveLength(1);
  });
});
