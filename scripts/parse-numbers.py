#!/usr/bin/env python3
"""
BASELINE — extraction de `Performances.numbers` vers JSON (§9).

Le format IWA d'Apple se lit avec `numbers-parser` plutôt qu'en le
réimplémentant en TypeScript. Ce script ne fait qu'extraire et normaliser ;
c'est `scripts/seed-hockey.mts` qui insère dans Supabase.

    .venv/bin/python scripts/parse-numbers.py <fichier.numbers> <sortie.json>

Toutes les dates du fichier sont naïves. Les 6 matchs se jouent à Sherbrooke
entre janvier et février 2026, donc tous en EST (UTC−5) : l'heure avancée ne
commence que le 8 mars 2026.
"""

import json
import re
import sys
import warnings
from datetime import datetime, timedelta

warnings.filterwarnings("ignore")
from numbers_parser import Document  # noqa: E402

TZ = "-05:00"  # EST — voir docstring
SHIFT_TABLE = "Revue des présences individuelles sur glace (en jeu)"
PERIOD_TABLE = "Données du match"
DETAIL_TABLE = "Détails du match"


def seconds(value):
    """Durée → secondes. Les cellules vides ou '-' rendent None."""
    if isinstance(value, timedelta):
        return int(value.total_seconds())
    if isinstance(value, (int, float)):
        return int(value)
    return None


def yt_seconds(value):
    """Les timestamps YouTube sont stockés comme une heure depuis minuit."""
    if isinstance(value, datetime):
        return value.hour * 3600 + value.minute * 60 + value.second
    return seconds(value)


def number(value):
    if isinstance(value, bool):
        return value
    if isinstance(value, (int, float)):
        return value
    return None


def integer(value):
    n = number(value)
    return None if n is None else int(round(n))


def text(value):
    if value is None:
        return None
    if isinstance(value, str):
        stripped = value.strip()
        return None if stripped in ("", "-") else stripped
    return str(value)


def timestamp(value):
    if isinstance(value, datetime):
        return value.strftime("%Y-%m-%dT%H:%M:%S") + TZ
    return None


def period_label(value):
    """La colonne Période vaut 'E' pour l'échauffement, sinon 1.0 / 2.0 / 3.0."""
    if isinstance(value, str):
        return value.strip() or None
    if isinstance(value, (int, float)):
        return str(int(value))
    return None


def rows_of(sheet, name):
    for table in sheet.tables:
        if table.name.startswith(name):
            return table.rows(values_only=True)
    return None


def parse_details(rows):
    """`Détails du match` est une table clé/valeur."""
    return {str(r[0]).strip(): r[1] for r in rows if r and r[0] is not None}


# Le Game ID encode tout :
# 'IMU-B-H2026-S06 | 2026-02-24 22h19 | Mighty Coqs (LOC) 5 – 1 La Puck Patrouille (VIS) | …'
GAME_ID_RE = re.compile(r"^\s*([A-Z]+-[A-Z]-H\d{4}-S\d{2})")
SCORE_RE = re.compile(
    r"(?P<home>.+?)\s*\(LOC\)\s*(?P<hs>\d+)\s*[–-]\s*(?P<as>\d+)\s*(?P<away>.+?)\s*\(VIS\)"
)

MY_TEAM = "La Puck Patrouille"


def parse_game(sheet):
    details = parse_details(rows_of(sheet, DETAIL_TABLE))
    raw_id = str(details.get("Game ID", ""))

    match = GAME_ID_RE.match(raw_id)
    if not match:
        raise SystemExit(f"Game ID illisible dans la feuille {sheet.name!r} : {raw_id!r}")
    game_id = match.group(1)

    played_on = details.get("Date")
    start = details.get("Heure de début")
    # La cellule « Heure de début » ne porte qu'une heure fiable : sa date dérive
    # parfois (S06 indique le 17 février pour un match du 24). On recompose.
    start_time = None
    if isinstance(played_on, datetime) and isinstance(start, datetime):
        start_time = timestamp(played_on.replace(
            hour=start.hour, minute=start.minute, second=start.second
        ))

    teams = SCORE_RE.search(raw_id)
    home = away = None
    score_home = score_away = None
    if teams:
        home = teams.group("home").split("|")[-1].strip()
        away = teams.group("away").strip()
        score_home = int(teams.group("hs"))
        score_away = int(teams.group("as"))

    league = text(details.get("Ligue")) or ""
    return {
        "id": game_id,
        "played_on": played_on.strftime("%Y-%m-%d") if isinstance(played_on, datetime) else None,
        "start_time": start_time,
        "league": league.split("|")[0].strip() or None,
        "season": text(details.get("Saison")),
        "calibre": text(details.get("Calibre ")) or text(details.get("Calibre")),
        "week_no": integer(details.get("Semaine")) if not isinstance(details.get("Semaine"), str)
        else int(details["Semaine"]),
        "venue": text(details.get("Lieu")),
        "surface": text(details.get("Surface")),
        "city": text(details.get("Ville")),
        "team_home": home,
        "team_away": away,
        "score_home": score_home,
        "score_away": score_away,
        "is_home": (home == MY_TEAM) if home else None,
        "video_url": None,
    }


def parse_periods(sheet, game_id):
    rows = rows_of(sheet, PERIOD_TABLE)
    out = []
    for seq, row in enumerate(rows[1:], start=1):
        label = text(row[0])
        if label is None:
            continue
        out.append({
            "game_id": game_id,
            "label": label,
            "seq": seq,
            "yt_start_s": yt_seconds(row[1]),
            "yt_end_s": yt_seconds(row[2]),
            "duration_s": seconds(row[3]),
            "clock_time": timestamp(row[4]),
            "mpp_s": seconds(row[5]),
            "score_home": integer(row[6]),
            "score_away": integer(row[7]),
        })
    return out


def parse_shifts(sheet, game_id):
    rows = rows_of(sheet, SHIFT_TABLE)
    out = []
    current_period = None
    for row in rows[1:]:
        label = period_label(row[0])
        if label is None and row[2] is None:
            continue  # ligne vide
        # Numbers n'inscrit la période que sur sa première ligne : on reporte.
        if label is not None:
            current_period = label
        out.append({
            "game_id": game_id,
            "period_label": current_period,
            "shift_no": integer(row[1]),
            "ht_id": integer(row[2]),
            "start_time": timestamp(row[3]),
            "end_time": timestamp(row[4]),
            "duration_s": seconds(row[5]),
            "rest_s": seconds(row[6]),
            "time_oz_s": seconds(row[7]),
            "time_dz_s": seconds(row[8]),
            "goals": integer(row[9]) or 0,
            "assists": integer(row[10]) or 0,
            "points": integer(row[11]) or 0,
            "sog": integer(row[12]) or 0,
            "blocks": integer(row[13]) or 0,
            "passes_attempted": integer(row[14]) or 0,
            "passes_completed": integer(row[15]) or 0,
            "hits": integer(row[16]) or 0,
            "giveaways": integer(row[17]) or 0,
            "team_gf": integer(row[18]) or 0,
            "team_ga": integer(row[19]) or 0,
            "plus_minus": integer(row[20]) or 0,
            "bodychecks": integer(row[21]) or 0,
            "pim_s": seconds(row[22]) or 0,
            "manpower": text(row[23]),
            "distance_m": number(row[24]),
            "avg_speed_kmh": number(row[25]),
            "max_speed_kmh": number(row[26]),
            "explosivity_index": number(row[27]),
            "hr_min": integer(row[28]),
            "hr_max": integer(row[29]),
            "hr_amplitude": integer(row[30]),
            "calories": integer(row[31]),
            "yt_start_s": yt_seconds(row[32]),
            "yt_end_s": yt_seconds(row[33]),
            "highlight": bool(row[34]) if row[34] is not None else False,
            "observation": text(row[35]),
        })
    return out


def main():
    if len(sys.argv) != 3:
        raise SystemExit(__doc__)
    source, target = sys.argv[1], sys.argv[2]

    doc = Document(source)
    games, periods, shifts, skipped = [], [], [], []
    seen = {}

    for sheet in doc.sheets:
        if rows_of(sheet, SHIFT_TABLE) is None:
            continue  # 'Saison H26' — agrégats recalculés par les vues SQL

        game = parse_game(sheet)
        sheet_shifts = parse_shifts(sheet, game["id"])

        # Garde-fou 1 — une feuille dont aucun shift n'a d'heure de début est un
        # gabarit non rempli. L'importer injecterait des zéros dans toutes les
        # moyennes de saison.
        if not any(s["start_time"] for s in sheet_shifts):
            skipped.append({
                "sheet": sheet.name,
                "game_id": game["id"],
                "reason": "gabarit non rempli — aucun shift n'a d'heure de début",
                "shifts": len(sheet_shifts),
            })
            continue

        # Garde-fou 2 — deux feuilles qui portent le même Game ID décrivent le
        # même match. On garde la première et on signale.
        if game["id"] in seen:
            skipped.append({
                "sheet": sheet.name,
                "game_id": game["id"],
                "reason": f"Game ID déjà vu dans la feuille {seen[game['id']]!r}",
                "shifts": len(sheet_shifts),
            })
            continue

        seen[game["id"]] = sheet.name
        games.append(game)
        periods.extend(parse_periods(sheet, game["id"]))
        shifts.extend(sheet_shifts)

    payload = {"games": games, "periods": periods, "shifts": shifts, "skipped": skipped}
    with open(target, "w", encoding="utf-8") as fh:
        json.dump(payload, fh, ensure_ascii=False, indent=2)

    warmups = sum(1 for s in shifts if s["period_label"] == "E")
    print(
        f"{len(games)} matchs · {len(periods)} périodes · {len(shifts)} shifts "
        f"(dont {warmups} d'échauffement) → {target}"
    )
    for s in skipped:
        print(f"  ⚠ feuille {s['sheet']!r} écartée ({s['shifts']} shifts) : {s['reason']}")


if __name__ == "__main__":
    main()
