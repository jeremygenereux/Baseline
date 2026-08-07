import { describe, expect, it } from "vitest";

import { ENTRY_FORMS } from "@/lib/schemas/entry";
import {
  MONTHLY_BILAN,
  PROTOCOLS,
  monthlyProtocols,
  protocolFor,
  totalMinutes,
} from "@/lib/protocols";

describe("contenu des protocoles", () => {
  it("dit toujours ce que le test mesure et ce qu'il faut", () => {
    for (const p of PROTOCOLS) {
      expect(p.purpose.length, p.key).toBeGreaterThan(40);
      expect(p.equipment.length, p.key).toBeGreaterThan(0);
      expect(p.estimatedMin, p.key).toBeGreaterThan(0);
      expect(p.steps.length, p.key).toBeGreaterThan(1);
    }
  });

  it("donne des consignes à faire, pas des paragraphes à lire", () => {
    for (const p of PROTOCOLS) {
      for (const step of p.steps) {
        expect(step.instructions.length, `${p.key}/${step.id}`).toBeGreaterThan(0);
        for (const line of step.instructions) {
          // Une consigne tient sur une ligne : au-delà, ce n'est plus une action.
          expect(line.length, `${p.key}/${step.id} : « ${line} »`).toBeLessThan(110);
        }
      }
    }
  });

  it("explique ce qui change quand l'étape est ratée", () => {
    // C'est ce qui transforme une consigne en raison de la suivre. Au moins la
    // moitié des étapes de chaque protocole doivent la porter.
    for (const p of PROTOCOLS) {
      const avecRaison = p.steps.filter((s) => s.why != null).length;
      expect(avecRaison / p.steps.length, p.key).toBeGreaterThanOrEqual(0.5);
    }
  });

  it("chiffre l'effet quand il le peut", () => {
    // « ça fausse un peu » ne fait pas suivre une consigne ; « 5 à 10 mmHg », si.
    const tension = protocolFor("blood-pressure")!;
    const chiffres = tension.steps.filter((s) => /\d/.test(s.why ?? ""));
    expect(chiffres.length).toBeGreaterThanOrEqual(3);
  });

  it("n'a ni clé ni étape en double", () => {
    const keys = PROTOCOLS.map((p) => p.key);
    expect(new Set(keys).size).toBe(keys.length);
    for (const p of PROTOCOLS) {
      const ids = p.steps.map((s) => s.id);
      expect(new Set(ids).size, p.key).toBe(ids.length);
    }
  });
});

describe("liaison avec les formulaires", () => {
  it("ne guide que des tests qui ont un formulaire", () => {
    // Un protocole sans saisie mènerait à un cul-de-sac.
    const forms = new Set<string>(ENTRY_FORMS.map((f) => f.key));
    for (const p of PROTOCOLS) {
      if (p.key === "blood-pressure") continue; // ajouté avec son propre formulaire
      expect(forms.has(p.key), `${p.key} n'a pas de formulaire`).toBe(true);
    }
  });

  it("retourne null sur une clé inconnue plutôt que d'inventer", () => {
    expect(protocolFor("massage-thaï")).toBeNull();
  });
});

describe("bilan mensuel", () => {
  it("enchaîne des protocoles qui existent", () => {
    expect(monthlyProtocols()).toHaveLength(MONTHLY_BILAN.length);
  });

  it("place ce qui fatigue en dernier", () => {
    // Un IMTP fausse la tension et les circonférences pour l'heure qui suit :
    // le repos d'abord, l'effort ensuite.
    const ordre = monthlyProtocols().map((p) => p.key);
    expect(ordre.indexOf("blood-pressure")).toBeLessThan(ordre.indexOf("isometric"));
    expect(ordre.indexOf("circumference")).toBeLessThan(ordre.indexOf("isometric"));
    expect(ordre.indexOf("jump")).toBe(ordre.length - 1);
  });

  it("annonce une durée honnête", () => {
    const total = totalMinutes(monthlyProtocols());
    expect(total).toBeGreaterThan(30);
    expect(total).toBeLessThan(90);
  });
});
