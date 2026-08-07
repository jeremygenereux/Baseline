import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { checkMesh, parseObjStats } from "@/lib/obj-mesh";

/** Petit maillage synthétique : une hauteur connue, deux faces. */
function obj(heightUnits: number): string {
  return [
    "v -0.2 0 -0.1",
    `v 0.2 ${heightUnits} 0.1`,
    "v 0.1 0.5 0",
    "f 1 2 3",
    "f 3 2 1",
  ].join("\n");
}

describe("analyse d'un maillage OBJ (v0.2)", () => {
  it("compte les sommets et les faces", () => {
    const stats = parseObjStats(obj(1.7))!;
    expect(stats.vertexCount).toBe(3);
    expect(stats.faceCount).toBe(2);
  });

  it("déduit l'axe vertical de la plus grande étendue", () => {
    expect(parseObjStats(obj(1.7))!.upAxis).toBe("y");
    expect(parseObjStats(obj(1.7))!.heightUnits).toBeCloseTo(1.7, 6);
  });

  it("accepte un maillage cohérent avec la taille du profil", () => {
    const result = checkMesh(obj(1.731), 172.5);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.scale).toBe(1);
      expect(result.heightM).toBeCloseTo(1.731, 3);
    }
  });

  it("reconnaît un export en centimètres", () => {
    const result = checkMesh(obj(173.1), 172.5);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.scale).toBe(0.01);
      expect(result.heightM).toBeCloseTo(1.731, 3);
    }
  });

  it("refuse une échelle incohérente plutôt que d'afficher un avatar plausible", () => {
    // 1,20 m contre 1,725 m au profil : 30 % d'écart.
    const result = checkMesh(obj(1.2), 172.5);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toContain("Échelle incohérente");
  });

  it("sans taille de profil, retient l'unité qui donne une taille humaine", () => {
    const result = checkMesh(obj(1731), null); // millimètres
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.scale).toBe(0.001);
  });

  it("refuse un fichier qui n'est pas un OBJ", () => {
    expect(checkMesh("bonjour", 172.5).ok).toBe(false);
    expect(parseObjStats("")).toBeNull();
  });

  it("refuse un nuage de points sans faces", () => {
    const result = checkMesh("v 0 0 0\nv 0 1.7 0", 172.5);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toContain("Aucune face");
  });

  it("lit le vrai scan ZOZO Fit", () => {
    const path =
      "/Users/jeremygenereux/Downloads/Scan.obj";
    let text: string;
    try {
      text = readFileSync(path, "utf-8");
    } catch {
      return; // fichier absent sur une autre machine : test ignoré
    }

    const result = checkMesh(text, 172.5);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.stats.vertexCount).toBe(13348);
      expect(result.stats.faceCount).toBe(26692);
      expect(result.stats.upAxis).toBe("y");
      expect(result.heightM).toBeCloseTo(1.731, 2);
      expect(result.scale).toBe(1);
    }
  });
});
