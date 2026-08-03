import { describe, expect, it } from "vitest";

import {
  countedShifts,
  detectDelimiter,
  mapColumns,
  parseDuration,
  parseShiftCsv,
  splitCsvLine,
} from "@/lib/hockey-csv";

const HEADER =
  "Période,Shift,HT ID,Heure de Début,Heure de Fin,Durée,Temps de repos," +
  "Temps passé en zone offensive,Temps passé en zone défensive,Buts - G," +
  "Passes décisives - A,Points - P,Tirs cadrés - SOG,Tirs adverses bloqués - BS," +
  "Passes effectuées,Passes réussies - PSC,Hits,Giveaways - GV," +
  "Buts marqués par l'équipe (Hors Powerplay),Buts accordés par l'équipe (Hors Powerplay)," +
  "+/-,Mise en échec,Minutes de pénalités reçues (PIM),Manpower,Distance Parcourue (m)," +
  "Vitesse moyenne (km/h),Vitesse Maximale (km/h),Index explosivité (Vmax / durée)," +
  "Rythme Minimum (bpm),Rythme Maximum (bpm),Amplitude Cardiaque,Calories brulées (cal)," +
  "Timestamp YT Début,Timestamp YT Fin,Highlight,Observation";

const ROW_WARMUP =
  "E,,1,22:13:26,22:17:15,4:05,-,-,-,-,-,-,-,-,-,-,-,-,-,-,-,-,-,-,93.44,0.97,19.3,3.33,108,163,55,44,0:00,4:05,,";
const ROW_SHIFT =
  "1,1,2,22:19:14,22:20:15,1:01,0:00,,1:01,,,0,,,,,,,,,0,,0:00,Égalité,86.73,5.12,16.1,15.84,130,189,59,27,5:48,6:49,,";

describe("import CSV des présences (§6.4)", () => {
  it("découpe en respectant les guillemets", () => {
    expect(splitCsvLine('a,"b,c",d', ",")).toEqual(["a", "b,c", "d"]);
    expect(splitCsvLine('a,"il a dit ""non""",c', ",")).toEqual([
      "a",
      'il a dit "non"',
      "c",
    ]);
  });

  it("détecte le séparateur", () => {
    expect(detectDelimiter("a,b,c")).toBe(",");
    expect(detectDelimiter("a;b;c;d")).toBe(";");
  });

  it("convertit les durées mm:ss et hh:mm:ss", () => {
    expect(parseDuration("1:01")).toBe(61);
    expect(parseDuration("4:05")).toBe(245);
    expect(parseDuration("0:04:05")).toBe(245);
    expect(parseDuration("61")).toBe(61);
    expect(parseDuration("-")).toBeNull();
    expect(parseDuration("")).toBeNull();
  });

  it("reconnaît les 36 en-têtes du fichier Numbers", () => {
    const { unmatched, matchedByHeader } = mapColumns(splitCsvLine(HEADER, ","));
    expect(unmatched).toEqual([]);
    expect(matchedByHeader).toBe(36);
  });

  it("parse une présence complète", () => {
    const { rows, skipped } = parseShiftCsv(`${HEADER}\n${ROW_SHIFT}`);
    expect(skipped).toEqual([]);
    expect(rows).toHaveLength(1);

    const row = rows[0];
    expect(row.period_label).toBe("1");
    expect(row.duration_s).toBe(61);
    expect(row.rest_s).toBe(0);
    expect(row.time_dz_s).toBe(61);
    expect(row.max_speed_kmh).toBe(16.1);
    expect(row.hr_max).toBe(189);
    expect(row.manpower).toBe("Égalité");
    expect(row.yt_start_s).toBe(348);
    expect(row.highlight).toBe(false);
  });

  it("distingue une case vide d'un zéro mesuré", () => {
    const { rows } = parseShiftCsv(`${HEADER}\n${ROW_SHIFT}`);
    // « Temps de repos » vaut 0:00 → zéro mesuré.
    expect(rows[0].rest_s).toBe(0);
    // « Zone offensive » est vide → absence, pas zéro.
    expect(rows[0].time_oz_s).toBeNull();
  });

  it("importe l'échauffement mais le laisse hors du compte", () => {
    const { rows } = parseShiftCsv(`${HEADER}\n${ROW_WARMUP}\n${ROW_SHIFT}`);
    expect(rows).toHaveLength(2);
    expect(countedShifts(rows)).toBe(1);
  });

  it("rapporte les lignes ignorées plutôt que de les avaler", () => {
    const junk = ",,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,";
    const { rows, skipped } = parseShiftCsv(`${HEADER}\n${ROW_SHIFT}\n${junk}`);
    expect(rows).toHaveLength(1);
    expect(skipped).toEqual([
      { line: 3, reason: "ni durée ni identifiant de shift" },
    ]);
  });

  it("retombe sur l'ordre des colonnes sans en-têtes reconnaissables", () => {
    const { rows, mapping } = parseShiftCsv(`${ROW_SHIFT}\n${ROW_WARMUP}`);
    expect(mapping.duration_s).toBe(5);
    expect(rows).toHaveLength(2); // la 1re ligne est une donnée, pas un en-tête
  });

  it("accepte le point-virgule d'Excel francophone", () => {
    const semi = `${HEADER.replaceAll(",", ";")}\n${ROW_SHIFT.replaceAll(",", ";")}`;
    const { rows, delimiter } = parseShiftCsv(semi);
    expect(delimiter).toBe(";");
    expect(rows[0].duration_s).toBe(61);
  });
});
