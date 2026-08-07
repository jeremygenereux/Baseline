import { describe, expect, it } from "vitest";

import { NAV_GROUPS, TOOLS, groupForPath } from "@/lib/navigation";
import { SYSTEMS } from "@/lib/systems";

describe("plan de navigation", () => {
  it("met le rituel et l'atlas au premier niveau — rien d'autre", () => {
    expect(NAV_GROUPS.map((g) => g.key)).toEqual(["bilan", "sante"]);
  });

  it("range les cinq systèmes sous Santé, URLs inchangées", () => {
    for (const s of SYSTEMS) {
      expect(groupForPath(s.href)?.key, s.href).toBe("sante");
    }
    expect(groupForPath("/sante")?.key).toBe("sante");
  });

  it("rattache le parcours de bilan à son groupe", () => {
    expect(groupForPath("/bilan")?.key).toBe("bilan");
    expect(groupForPath("/bilan/hebdo")?.key).toBe("bilan");
    expect(groupForPath("/bilan/mensuel")?.key).toBe("bilan");
  });

  it("garde le hockey dans Santé, sous-routes comprises", () => {
    // `/hockey` n'est pas redirigé : c'est un écran à part entière.
    expect(groupForPath("/hockey")?.key).toBe("sante");
    expect(groupForPath("/hockey/import")?.key).toBe("sante");
    expect(groupForPath("/hockey/9f2c-1")?.key).toBe("sante");
  });

  it("donne un groupe aux écrans transverses", () => {
    for (const route of ["/saisir", "/importer", "/profil", "/liens"]) {
      expect(groupForPath(route)?.key, route).toBe("outils");
    }
    expect(TOOLS.items).toHaveLength(4);
  });

  it("laisse l'accueil hors des groupes", () => {
    expect(groupForPath("/")).toBeNull();
  });

  it("ne laisse aucun groupe vide ni aucun libellé en double", () => {
    const labels = [...NAV_GROUPS, TOOLS].map((g) => g.label);
    expect(new Set(labels).size).toBe(labels.length);
    for (const g of [...NAV_GROUPS, TOOLS]) expect(g.items.length).toBeGreaterThan(0);
  });
});
