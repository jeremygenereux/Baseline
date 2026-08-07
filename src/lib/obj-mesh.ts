/**
 * BASELINE — analyse d'un maillage OBJ (v0.2).
 *
 * Un fichier de scan corporel n'est accepté qu'après contrôle : compte de
 * sommets, boîte englobante, et surtout **cohérence d'échelle avec la taille
 * du profil**. Un OBJ exporté en centimètres ou en pouces produirait un
 * avatar plausible et des comparaisons fausses — exactement le genre de
 * mesure que le §5 refuse.
 *
 * Fonction pure, testée : le parsing d'un fichier téléversé est le premier
 * endroit où une erreur silencieuse s'installe.
 */

export interface MeshStats {
  vertexCount: number;
  faceCount: number;
  /** Boîte englobante en unités du fichier. */
  min: [number, number, number];
  max: [number, number, number];
  /** Axe vertical déduit : celui de plus grande étendue. */
  upAxis: "x" | "y" | "z";
  heightUnits: number;
}

export type MeshCheck =
  | { ok: true; stats: MeshStats; heightM: number; scale: number; scaleNote: string }
  | { ok: false; reason: string; stats?: MeshStats };

const MAX_VERTICES = 500_000;

/** Facteurs vers le mètre pour les unités qu'exportent les scanners. */
const UNIT_CANDIDATES: { scale: number; note: string }[] = [
  { scale: 1, note: "mètres" },
  { scale: 0.01, note: "centimètres" },
  { scale: 0.001, note: "millimètres" },
  { scale: 0.0254, note: "pouces" },
];

export function parseObjStats(text: string): MeshStats | null {
  let vertexCount = 0;
  let faceCount = 0;
  const min: [number, number, number] = [Infinity, Infinity, Infinity];
  const max: [number, number, number] = [-Infinity, -Infinity, -Infinity];

  for (const line of text.split("\n")) {
    if (line.startsWith("v ")) {
      const parts = line.split(/\s+/);
      const x = Number(parts[1]);
      const y = Number(parts[2]);
      const z = Number(parts[3]);
      if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) continue;
      vertexCount++;
      const coords = [x, y, z];
      for (let i = 0; i < 3; i++) {
        if (coords[i] < min[i]) min[i] = coords[i];
        if (coords[i] > max[i]) max[i] = coords[i];
      }
    } else if (line.startsWith("f ")) {
      faceCount++;
    }
  }

  if (vertexCount === 0) return null;

  const extents: [number, number, number] = [
    max[0] - min[0],
    max[1] - min[1],
    max[2] - min[2],
  ];
  const upIndex = extents.indexOf(Math.max(...extents));

  return {
    vertexCount,
    faceCount,
    min,
    max,
    upAxis: (["x", "y", "z"] as const)[upIndex],
    heightUnits: extents[upIndex],
  };
}

/**
 * Vérifie qu'un maillage est exploitable et déduit son unité en le comparant
 * à la taille connue de l'athlète. Sans taille de référence, on n'accepte que
 * les fichiers dont la hauteur tombe déjà dans une plage humaine en mètres.
 */
export function checkMesh(text: string, profileHeightCm: number | null): MeshCheck {
  const stats = parseObjStats(text);
  if (!stats) {
    return { ok: false, reason: "Aucun sommet trouvé : ce fichier n'est pas un OBJ." };
  }
  if (stats.faceCount === 0) {
    return { ok: false, reason: "Aucune face : maillage inexploitable.", stats };
  }
  if (stats.vertexCount > MAX_VERTICES) {
    return {
      ok: false,
      reason: `${stats.vertexCount.toLocaleString("fr-CA")} sommets — trop lourd pour l'affichage (max ${MAX_VERTICES.toLocaleString("fr-CA")}).`,
      stats,
    };
  }

  // Sans taille de profil : on retient l'unité qui place la hauteur entre
  // 1,20 m et 2,30 m.
  if (profileHeightCm == null) {
    const plausible = UNIT_CANDIDATES.find((u) => {
      const h = stats.heightUnits * u.scale;
      return h >= 1.2 && h <= 2.3;
    });
    if (!plausible) {
      return {
        ok: false,
        reason:
          `Hauteur du maillage : ${stats.heightUnits.toFixed(2)} unités. ` +
          `Aucune unité courante n'en fait une taille humaine.`,
        stats,
      };
    }
    return {
      ok: true,
      stats,
      scale: plausible.scale,
      heightM: stats.heightUnits * plausible.scale,
      scaleNote: `unité déduite : ${plausible.note}`,
    };
  }

  // Avec la taille du profil : on choisit l'unité qui s'en approche le plus,
  // et on refuse au-delà de 5 % d'écart.
  const target = profileHeightCm / 100;
  const best = UNIT_CANDIDATES.map((u) => {
    const h = stats.heightUnits * u.scale;
    return { ...u, h, error: Math.abs(h - target) / target };
  }).sort((a, b) => a.error - b.error)[0];

  if (best.error > 0.05) {
    return {
      ok: false,
      reason:
        `Échelle incohérente : le maillage fait ${best.h.toFixed(2)} m contre ` +
        `${target.toFixed(2)} m au profil (${(best.error * 100).toFixed(1)} % d'écart). ` +
        `Vérifie l'unité d'export.`,
      stats,
    };
  }

  return {
    ok: true,
    stats,
    scale: best.scale,
    heightM: best.h,
    scaleNote:
      `${best.note} · ${(best.error * 100).toFixed(1)} % d'écart avec la taille du profil`,
  };
}
