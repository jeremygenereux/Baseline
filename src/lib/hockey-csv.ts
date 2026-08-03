/**
 * BASELINE — import CSV des présences hockey (§6.4).
 *
 * Le CSV attendu est celui du tableau « Revue des présences individuelles sur
 * glace » : 36 colonnes. Le mapping se fait sur les en-têtes, avec repli sur
 * l'ordre des colonnes si les en-têtes ne sont pas reconnus.
 *
 * Fonctions pures, testées : le parsing d'un fichier collé à la main est
 * exactement le genre d'endroit où une erreur silencieuse coûte une saison.
 */

export interface CsvColumn {
  /** Colonne de `hockey_shift`. */
  field: string;
  label: string;
  /** Fragments d'en-tête reconnus, en minuscules sans accents. */
  matches: string[];
  kind: "text" | "int" | "number" | "duration" | "bool";
}

/** Les 36 colonnes, dans l'ordre du fichier Numbers (§9). */
export const CSV_COLUMNS: CsvColumn[] = [
  { field: "period_label", label: "Période", matches: ["periode"], kind: "text" },
  { field: "shift_no", label: "Shift", matches: ["shift"], kind: "int" },
  { field: "ht_id", label: "HT ID", matches: ["ht id", "htid"], kind: "int" },
  { field: "start_time", label: "Heure de début", matches: ["heure de debut"], kind: "text" },
  { field: "end_time", label: "Heure de fin", matches: ["heure de fin"], kind: "text" },
  { field: "duration_s", label: "Durée", matches: ["duree"], kind: "duration" },
  { field: "rest_s", label: "Temps de repos", matches: ["repos"], kind: "duration" },
  { field: "time_oz_s", label: "Zone offensive", matches: ["zone offensive"], kind: "duration" },
  { field: "time_dz_s", label: "Zone défensive", matches: ["zone defensive"], kind: "duration" },
  { field: "goals", label: "Buts", matches: ["buts - g", "buts-g"], kind: "int" },
  { field: "assists", label: "Passes décisives", matches: ["passes decisives"], kind: "int" },
  { field: "points", label: "Points", matches: ["points"], kind: "int" },
  { field: "sog", label: "Tirs cadrés", matches: ["tirs cadres", "sog"], kind: "int" },
  { field: "blocks", label: "Tirs bloqués", matches: ["bloques", "bs"], kind: "int" },
  { field: "passes_attempted", label: "Passes effectuées", matches: ["passes effectuees"], kind: "int" },
  { field: "passes_completed", label: "Passes réussies", matches: ["passes reussies", "psc"], kind: "int" },
  { field: "hits", label: "Hits", matches: ["hits"], kind: "int" },
  { field: "giveaways", label: "Giveaways", matches: ["giveaways", "gv"], kind: "int" },
  { field: "team_gf", label: "Buts équipe", matches: ["buts marques par l'equipe", "buts marques"], kind: "int" },
  { field: "team_ga", label: "Buts accordés", matches: ["buts accordes"], kind: "int" },
  { field: "plus_minus", label: "+/-", matches: ["+/-"], kind: "int" },
  { field: "bodychecks", label: "Mise en échec", matches: ["mise en echec"], kind: "int" },
  { field: "pim_s", label: "PIM", matches: ["penalites", "pim"], kind: "duration" },
  { field: "manpower", label: "Manpower", matches: ["manpower"], kind: "text" },
  { field: "distance_m", label: "Distance", matches: ["distance"], kind: "number" },
  { field: "avg_speed_kmh", label: "Vitesse moyenne", matches: ["vitesse moyenne"], kind: "number" },
  { field: "max_speed_kmh", label: "Vitesse max", matches: ["vitesse maximale", "vitesse max"], kind: "number" },
  { field: "explosivity_index", label: "Index explosivité", matches: ["explosivite"], kind: "number" },
  { field: "hr_min", label: "Rythme min", matches: ["rythme minimum", "rythme min"], kind: "int" },
  { field: "hr_max", label: "Rythme max", matches: ["rythme maximum", "rythme max"], kind: "int" },
  { field: "hr_amplitude", label: "Amplitude cardiaque", matches: ["amplitude"], kind: "int" },
  { field: "calories", label: "Calories", matches: ["calories"], kind: "int" },
  { field: "yt_start_s", label: "YT début", matches: ["timestamp yt debut", "yt debut"], kind: "duration" },
  { field: "yt_end_s", label: "YT fin", matches: ["timestamp yt fin", "yt fin"], kind: "duration" },
  { field: "highlight", label: "Highlight", matches: ["highlight"], kind: "bool" },
  { field: "observation", label: "Observation", matches: ["observation"], kind: "text" },
];

function normalize(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/** Découpe une ligne CSV en respectant les guillemets et le séparateur donné. */
export function splitCsvLine(line: string, delimiter: string): string[] {
  const out: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === delimiter && !inQuotes) {
      out.push(current);
      current = "";
    } else {
      current += char;
    }
  }
  out.push(current);
  return out.map((c) => c.trim());
}

/** Numbers exporte en virgules, Excel francophone en points-virgules. */
export function detectDelimiter(headerLine: string): string {
  const counts = [",", ";", "\t"].map((d) => ({
    d,
    n: splitCsvLine(headerLine, d).length,
  }));
  return counts.sort((a, b) => b.n - a.n)[0].d;
}

/** `1:18`, `0:04:17` ou un nombre de secondes → secondes. */
export function parseDuration(raw: string): number | null {
  const value = raw.trim();
  if (value === "" || value === "-") return null;
  if (value.includes(":")) {
    const parts = value.split(":").map((p) => Number(p.replace(",", ".")));
    if (parts.some((p) => !Number.isFinite(p))) return null;
    return parts.reduce((acc, p) => acc * 60 + p, 0);
  }
  const n = Number(value.replace(",", "."));
  return Number.isFinite(n) ? Math.round(n) : null;
}

export function parseNumber(raw: string): number | null {
  const value = raw.trim();
  if (value === "" || value === "-") return null;
  const n = Number(value.replace(/\s/g, "").replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

function parseCell(raw: string, kind: CsvColumn["kind"]): unknown {
  const value = raw.trim();
  switch (kind) {
    case "duration":
      return parseDuration(value);
    case "number":
      return parseNumber(value);
    case "int": {
      const n = parseNumber(value);
      return n == null ? null : Math.round(n);
    }
    case "bool":
      return ["oui", "yes", "true", "1", "x", "✓"].includes(normalize(value));
    default:
      return value === "" || value === "-" ? null : value;
  }
}

export interface ColumnMapping {
  /** Index de colonne du CSV pour chaque champ, ou `null` si absente. */
  [field: string]: number | null;
}

/** Associe chaque champ à une colonne, par en-tête puis par position. */
export function mapColumns(headers: string[]): {
  mapping: ColumnMapping;
  matchedByHeader: number;
  unmatched: string[];
} {
  const normalized = headers.map(normalize);
  const mapping: ColumnMapping = {};
  const used = new Set<number>();
  let matchedByHeader = 0;

  for (const column of CSV_COLUMNS) {
    const index = normalized.findIndex(
      (h, i) => !used.has(i) && h !== "" && column.matches.some((m) => h.includes(m)),
    );
    if (index >= 0) {
      mapping[column.field] = index;
      used.add(index);
      matchedByHeader++;
    } else {
      mapping[column.field] = null;
    }
  }

  // Repli : si presque rien n'a matché, le fichier est probablement sans
  // en-têtes reconnaissables — on retombe sur l'ordre des 36 colonnes.
  if (matchedByHeader < 6 && headers.length >= CSV_COLUMNS.length) {
    CSV_COLUMNS.forEach((column, i) => {
      mapping[column.field] = i;
    });
  }

  const unmatched = CSV_COLUMNS.filter((c) => mapping[c.field] == null).map(
    (c) => c.label,
  );

  return { mapping, matchedByHeader, unmatched };
}

export interface ParsedCsv {
  headers: string[];
  mapping: ColumnMapping;
  unmatched: string[];
  rows: Record<string, unknown>[];
  /** Lignes ignorées, avec la raison — jamais en silence. */
  skipped: { line: number; reason: string }[];
  delimiter: string;
}

/**
 * Parse un CSV de présences. Une ligne sans durée ni identifiant est ignorée
 * et rapportée : un import silencieux qui avale des lignes est pire que pas
 * d'import du tout.
 */
export function parseShiftCsv(text: string): ParsedCsv {
  const lines = text
    .split(/\r?\n/)
    .filter((l, i) => i === 0 || l.trim() !== "");

  if (lines.length === 0) {
    return {
      headers: [],
      mapping: {},
      unmatched: [],
      rows: [],
      skipped: [],
      delimiter: ",",
    };
  }

  const delimiter = detectDelimiter(lines[0]);
  const headers = splitCsvLine(lines[0], delimiter);
  const { mapping, matchedByHeader, unmatched } = mapColumns(headers);

  // Si les en-têtes n'ont pas été reconnus, la première ligne est une donnée.
  const dataLines = matchedByHeader >= 6 ? lines.slice(1) : lines;
  const offset = matchedByHeader >= 6 ? 2 : 1;

  const rows: Record<string, unknown>[] = [];
  const skipped: { line: number; reason: string }[] = [];

  dataLines.forEach((line, i) => {
    if (line.trim() === "") return;
    const cells = splitCsvLine(line, delimiter);
    const row: Record<string, unknown> = {};

    for (const column of CSV_COLUMNS) {
      const index = mapping[column.field];
      row[column.field] =
        index == null || index >= cells.length
          ? column.kind === "bool"
            ? false
            : null
          : parseCell(cells[index], column.kind);
    }

    if (row.duration_s == null && row.ht_id == null && row.shift_no == null) {
      skipped.push({ line: i + offset, reason: "ni durée ni identifiant de shift" });
      return;
    }

    rows.push(row);
  });

  return { headers, mapping, unmatched, rows, skipped, delimiter };
}

/** Nombre de présences hors échauffement — celles qui comptent (§9). */
export function countedShifts(rows: Record<string, unknown>[]): number {
  return rows.filter((r) => r.period_label !== "E").length;
}
