"use client";

import { Fragment, useState } from "react";

import { mmss } from "@/lib/format";
import type { Shift } from "@/lib/hockey-types";
import { fr } from "@/lib/rules/validity";

/** §6.4 niveau Shift — ligne dépliable avec les 36 champs, lien vers le timestamp YouTube. */

/**
 * Heure murale d'un horodatage ISO. Postgres rend l'instant en UTC ; tranché
 * brut, un match de 22 h 19 s'afficherait à 03 h 19. Les matchs se jouent à
 * Sherbrooke, donc on formate dans ce fuseau.
 */
// `en-CA` plutôt que `fr-CA` : rend « 22:19:02 » là où le français donne
// « 22 h 19 min 02 s », illisible dans une colonne de tableau.
const RINK_TIME = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Toronto",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false,
});

function clock(iso: string | null): string | null {
  if (!iso) return null;
  const parsed = Date.parse(iso);
  return Number.isNaN(parsed) ? null : RINK_TIME.format(new Date(parsed));
}

function field(label: string, value: string | number | null | undefined, unit = "") {
  return {
    label,
    value:
      value == null || value === "" ? "—" : `${value}${unit ? ` ${unit}` : ""}`,
  };
}

function detailFields(s: Shift) {
  return [
    field("Période", s.periodLabel === "E" ? "Échauffement" : s.periodLabel),
    field("Shift n°", s.shiftNo),
    field("HT ID", s.htId),
    field("Heure de début", clock(s.startTime)),
    field("Heure de fin", clock(s.endTime)),
    field("Durée", mmss(s.durationS)),
    field("Repos", mmss(s.restS)),
    field("Zone offensive", mmss(s.timeOzS)),
    field("Zone défensive", mmss(s.timeDzS)),
    field("Manpower", s.manpower),
    field("Buts", s.goals),
    field("Passes décisives", s.assists),
    field("Points", s.points),
    field("Tirs cadrés", s.sog),
    field("Tirs bloqués", s.blocks),
    field("Passes effectuées", s.passesAttempted),
    field("Passes réussies", s.passesCompleted),
    field("Hits", s.hits),
    field("Giveaways", s.giveaways),
    field("Buts équipe", s.teamGf),
    field("Buts accordés", s.teamGa),
    field("+/-", s.plusMinus),
    field("Mises en échec", s.bodychecks),
    field("PIM", mmss(s.pimS)),
    field("Distance", s.distanceM == null ? null : Math.round(s.distanceM), "m"),
    field("Vitesse moy.", s.avgSpeedKmh == null ? null : fr(s.avgSpeedKmh, 2), "km/h"),
    field("Vitesse max", s.maxSpeedKmh == null ? null : fr(s.maxSpeedKmh, 1), "km/h"),
    field(
      "Index explosivité",
      s.explosivityIndex == null ? null : fr(s.explosivityIndex, 2),
    ),
    field("FC min", s.hrMin, "bpm"),
    field("FC max", s.hrMax, "bpm"),
    field("Amplitude card.", s.hrAmplitude, "bpm"),
    field("Calories", s.calories, "cal"),
    field("YT début", s.ytStartS == null ? null : mmss(s.ytStartS)),
    field("YT fin", s.ytEndS == null ? null : mmss(s.ytEndS)),
    field("Highlight", s.highlight ? "Oui" : "Non"),
    field("Observation", s.observation),
  ];
}

function youtubeLink(videoUrl: string | null, atSeconds: number | null): string | null {
  if (!videoUrl || atSeconds == null) return null;
  const separator = videoUrl.includes("?") ? "&" : "?";
  return `${videoUrl}${separator}t=${Math.max(0, Math.floor(atSeconds))}s`;
}

export function ShiftRows({
  shifts,
  videoUrl,
}: {
  shifts: Shift[];
  videoUrl: string | null;
}) {
  const [open, setOpen] = useState<string | null>(null);

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[620px] text-sm">
        <thead>
          <tr className="text-left text-[var(--text-mute)]">
            <th className="px-5 py-3 font-normal">Shift</th>
            <th className="px-5 py-3 font-normal">Période</th>
            <th className="px-5 py-3 text-right font-normal">Durée</th>
            <th className="px-5 py-3 text-right font-normal">Repos</th>
            <th className="px-5 py-3 text-right font-normal">Vmax</th>
            <th className="px-5 py-3 text-right font-normal">Distance</th>
            <th className="px-5 py-3 text-right font-normal">P</th>
          </tr>
        </thead>
        <tbody>
          {shifts.map((s) => {
            const isOpen = open === s.id;
            const warmup = s.periodLabel === "E";
            return (
              <Fragment key={s.id}>
                <tr
                  onClick={() => setOpen(isOpen ? null : s.id)}
                  className={`cursor-pointer border-t border-[var(--border)] transition-colors duration-[120ms] hover:bg-[var(--surface-hi)] ${
                    isOpen ? "bg-[var(--surface-hi)]" : ""
                  }`}
                >
                  <td className="px-5 py-3">
                    <span className="font-data">{s.shiftNo ?? s.htId ?? "—"}</span>
                    {s.highlight ? (
                      <span className="ml-2 text-xs text-[var(--primary)]">★</span>
                    ) : null}
                  </td>
                  <td className="px-5 py-3 text-[var(--text-mute)]">
                    {warmup ? (
                      <span className="text-[var(--text-faint)]">
                        échauffement — hors agrégats
                      </span>
                    ) : (
                      s.periodLabel ?? "—"
                    )}
                  </td>
                  <td className="font-data px-5 py-3 text-right">{mmss(s.durationS)}</td>
                  <td className="font-data px-5 py-3 text-right text-[var(--text-mute)]">
                    {mmss(s.restS)}
                  </td>
                  <td className="font-data px-5 py-3 text-right">
                    {s.maxSpeedKmh == null ? "—" : fr(s.maxSpeedKmh, 1)}
                  </td>
                  <td className="font-data px-5 py-3 text-right text-[var(--text-mute)]">
                    {s.distanceM == null ? "—" : Math.round(s.distanceM)}
                  </td>
                  <td className="font-data px-5 py-3 text-right">
                    {s.points > 0 ? (
                      <span className="text-[var(--primary)]">{s.points}</span>
                    ) : (
                      <span className="text-[var(--text-faint)]">0</span>
                    )}
                  </td>
                </tr>

                {isOpen ? (
                  <tr className="bg-[var(--surface-hi)]">
                    <td colSpan={7} className="px-5 py-4">
                      <dl className="grid grid-cols-2 gap-x-6 gap-y-2 sm:grid-cols-3 lg:grid-cols-4">
                        {detailFields(s).map((f) => (
                          <div key={f.label} className="flex justify-between gap-3">
                            <dt className="text-xs text-[var(--text-mute)]">{f.label}</dt>
                            <dd className="font-data text-xs">{f.value}</dd>
                          </div>
                        ))}
                      </dl>
                      {youtubeLink(videoUrl, s.ytStartS) ? (
                        <a
                          href={youtubeLink(videoUrl, s.ytStartS)!}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-3 inline-block text-xs text-[var(--primary)] underline"
                        >
                          Voir ce shift sur la vidéo
                        </a>
                      ) : (
                        <p className="mt-3 text-xs text-[var(--text-faint)]">
                          Aucune URL de vidéo enregistrée pour ce match.
                        </p>
                      )}
                    </td>
                  </tr>
                ) : null}
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
