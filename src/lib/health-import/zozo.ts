/**
 * BASELINE — lecture du CSV ZOZO Fit (v0.4)
 *
 * ZOZO exporte un scan par ligne : poids, gras estimé, IMC et quinze
 * circonférences. Deux pièges, tous deux silencieux :
 *
 * - **Les unités suivent le réglage de l'app.** Un compte en impérial exporte
 *   des pouces et des livres sans le dire nulle part — 40,55 est un tour de
 *   poitrine plausible dans les deux systèmes. On tranche sur la taille
 *   (`height`) : un humain ne mesure pas 68 cm debout, ni 175 pouces.
 * - **La virgule est le séparateur**, mais rien n'interdit à ZOZO d'ajouter
 *   des colonnes : on lit par nom d'en-tête, jamais par position.
 *
 * Fonctions pures, testées sur l'export réel.
 */

export const IN_TO_CM = 2.54;
export const LB_TO_KG = 0.45359237;

export interface ZozoScan {
  /** Horodatage ISO du scan, tel que le CSV le donne (UTC, suffixe Z). */
  measuredAt: string;
  heightCm: number | null;
  weightKg: number | null;
  bodyFatPct: number | null;
  bmi: number | null;
  /** Circonférences en cm, par colonne de la table `zozo_scan`. */
  circumferencesCm: Record<ZozoSite, number | null>;
}

/** Colonnes du CSV → colonnes de `zozo_scan`, dans le même ordre. */
export const ZOZO_SITES = {
  neck: "neck_cm",
  shoulders: "shoulders_cm",
  chest: "chest_cm",
  upper_waist: "upper_waist_cm",
  lower_waist: "lower_waist_cm",
  hips: "hips_cm",
  upper_arm_left: "upper_arm_l_cm",
  upper_arm_right: "upper_arm_r_cm",
  forearm_left: "forearm_l_cm",
  forearm_right: "forearm_r_cm",
  thigh_left: "thigh_l_cm",
  thigh_right: "thigh_r_cm",
  calf_left: "calf_l_cm",
  calf_right: "calf_r_cm",
  ankle_left: "ankle_l_cm",
  ankle_right: "ankle_r_cm",
} as const;

export type ZozoSite = (typeof ZOZO_SITES)[keyof typeof ZOZO_SITES];

export interface ZozoParseResult {
  scans: ZozoScan[];
  /** Le système d'unités détecté — affiché, pour que la conversion soit visible. */
  unit: "imperial" | "metric";
  /** Lignes écartées, avec leur raison. */
  skipped: { line: number; reason: string }[];
}

const round1 = (v: number) => Math.round(v * 10) / 10;
const round2 = (v: number) => Math.round(v * 100) / 100;

function toNumber(raw: string | undefined): number | null {
  if (raw == null || raw.trim() === "") return null;
  const n = Number(raw.trim());
  return Number.isFinite(n) ? n : null;
}

/**
 * `2025-09-23 22:53:34Z` → ISO strict. Le CSV met un espace où ISO veut un T ;
 * PostgreSQL accepterait les deux, mais on normalise pour trier en texte.
 */
function toIso(raw: string): string | null {
  const m = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2})Z?$/.exec(raw.trim());
  return m ? `${m[1]}T${m[2]}Z` : null;
}

export function parseZozoCsv(text: string): ZozoParseResult {
  const lines = text.split(/\r?\n/).filter((l) => l.trim() !== "");
  if (lines.length < 2) {
    return { scans: [], unit: "metric", skipped: [{ line: 1, reason: "fichier vide" }] };
  }

  const header = lines[0].split(",").map((h) => h.trim());
  const col = (name: string) => header.indexOf(name);

  if (col("succeeded_at") === -1 || col("height") === -1) {
    return {
      scans: [],
      unit: "metric",
      skipped: [
        { line: 1, reason: "en-têtes inattendus — est-ce bien l'export ZOZO Fit ?" },
      ],
    };
  }

  // La taille tranche le système d'unités : 175 cm ou 68,9 po, jamais l'inverse.
  const firstHeight = toNumber(lines[1]?.split(",")[col("height")]);
  const imperial = firstHeight != null && firstHeight < 100;
  const cm = (v: number | null) => (v == null ? null : round1(imperial ? v * IN_TO_CM : v));
  const kg = (v: number | null) => (v == null ? null : round2(imperial ? v * LB_TO_KG : v));

  const scans: ZozoScan[] = [];
  const skipped: ZozoParseResult["skipped"] = [];

  for (let i = 1; i < lines.length; i++) {
    const cells = lines[i].split(",");
    const at = toIso(cells[col("succeeded_at")] ?? "");
    if (!at) {
      skipped.push({ line: i + 1, reason: "horodatage illisible" });
      continue;
    }

    const circumferencesCm = Object.fromEntries(
      Object.entries(ZOZO_SITES).map(([csvName, column]) => [
        column,
        cm(toNumber(cells[col(csvName)])),
      ]),
    ) as Record<ZozoSite, number | null>;

    scans.push({
      measuredAt: at,
      heightCm: cm(toNumber(cells[col("height")])),
      weightKg: kg(toNumber(cells[col("weight")])),
      // Le gras et l'IMC sont sans dimension : aucun système ne les touche.
      bodyFatPct: toNumber(cells[col("bfp")]),
      bmi: toNumber(cells[col("bmi")]),
      circumferencesCm,
    });
  }

  scans.sort((a, b) => a.measuredAt.localeCompare(b.measuredAt));
  return { scans, unit: imperial ? "imperial" : "metric", skipped };
}
