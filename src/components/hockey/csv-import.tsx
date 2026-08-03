"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import { importShifts, type ImportResult } from "@/app/hockey/actions";
import { NumberField, Segmented, TextField, Toggle } from "@/components/ui/form-controls";
import { CSV_COLUMNS, countedShifts, parseShiftCsv } from "@/lib/hockey-csv";
import { mmss } from "@/lib/format";

/**
 * §6.4 — « coller un CSV ou téléverser un fichier, avec mapping de colonnes et
 * prévisualisation avant validation ».
 *
 * Le parsing tourne dans le navigateur : on ne demande d'écrire en base
 * qu'après que l'utilisateur a vu ce qui sera écrit.
 */

const PREVIEW_ROWS = 6;

export function CsvImport({
  games,
  seasons,
}: {
  games: { id: string; label: string }[];
  seasons: string[];
}) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [mode, setMode] = useState<"new" | "existing">("new");
  const [gameId, setGameId] = useState(games[0]?.id ?? "");
  const [replace, setReplace] = useState(false);
  const [isHome, setIsHome] = useState(true);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [pending, startTransition] = useTransition();

  const [meta, setMeta] = useState({
    id: "",
    playedOn: "",
    season: seasons[0] ?? "",
    calibre: "",
    league: "Intra-Muros",
    weekNo: "",
    opponent: "",
    scoreFor: "",
    scoreAgainst: "",
    venue: "",
    surface: "",
    city: "",
    videoUrl: "",
  });

  const parsed = useMemo(() => (text.trim() ? parseShiftCsv(text) : null), [text]);

  async function onFile(file: File) {
    setText(await file.text());
    setResult(null);
  }

  function submit() {
    if (!parsed || parsed.rows.length === 0) return;
    setResult(null);

    const payload = {
      mode,
      replace,
      rows: parsed.rows,
      gameId: mode === "existing" ? gameId : undefined,
      game:
        mode === "new"
          ? {
              id: meta.id,
              playedOn: meta.playedOn,
              season: meta.season,
              calibre: meta.calibre || null,
              league: meta.league || null,
              weekNo: meta.weekNo === "" ? null : meta.weekNo,
              opponent: meta.opponent,
              isHome,
              scoreFor: meta.scoreFor === "" ? null : meta.scoreFor,
              scoreAgainst: meta.scoreAgainst === "" ? null : meta.scoreAgainst,
              venue: meta.venue || null,
              surface: meta.surface || null,
              city: meta.city || null,
              videoUrl: meta.videoUrl || null,
            }
          : undefined,
    };

    startTransition(async () => {
      const res = await importShifts(payload);
      setResult(res);
      if (res.ok && res.gameId) router.push(`/hockey/${res.gameId}`);
    });
  }

  const previewColumns = CSV_COLUMNS.filter((c) =>
    ["period_label", "shift_no", "duration_s", "rest_s", "max_speed_kmh", "distance_m"].includes(
      c.field,
    ),
  );

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <label htmlFor="csv" className="block text-sm text-[var(--text-mute)]">
          Coller le CSV des présences
        </label>
        <textarea
          id="csv"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setResult(null);
          }}
          rows={6}
          placeholder="Période,Shift,HT ID,Heure de Début,…"
          className="font-data w-full rounded-lg border border-[var(--border)] bg-[var(--surface-hi)] p-3 text-xs outline-none focus:border-[var(--border-hi)] focus:ring-2 focus:ring-[var(--primary)]/40"
        />
        <input
          type="file"
          accept=".csv,text/csv,text/plain"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void onFile(file);
          }}
          className="block w-full text-xs text-[var(--text-mute)] file:mr-3 file:rounded-lg file:border file:border-[var(--border)] file:bg-[var(--surface-hi)] file:px-3 file:py-2 file:text-xs file:text-[var(--text)]"
        />
      </div>

      {parsed ? (
        <div className="space-y-4 rounded-lg border border-[var(--border)] p-4">
          <div className="flex flex-wrap gap-x-6 gap-y-1 text-xs">
            <span className="text-[var(--text-mute)]">
              séparateur{" "}
              <span className="font-data text-[var(--text)]">
                {parsed.delimiter === "\t" ? "tabulation" : parsed.delimiter}
              </span>
            </span>
            <span className="text-[var(--text-mute)]">
              <span className="font-data text-[var(--primary)]">{parsed.rows.length}</span>{" "}
              présences, dont{" "}
              <span className="font-data text-[var(--text)]">
                {countedShifts(parsed.rows)}
              </span>{" "}
              hors échauffement
            </span>
            <span className="text-[var(--text-mute)]">
              <span className="font-data text-[var(--text)]">
                {CSV_COLUMNS.length - parsed.unmatched.length}
              </span>
              /{CSV_COLUMNS.length} colonnes reconnues
            </span>
          </div>

          {parsed.unmatched.length > 0 ? (
            <p className="text-xs text-[var(--amber)]">
              Colonnes non reconnues, elles resteront vides :{" "}
              {parsed.unmatched.join(", ")}
            </p>
          ) : null}

          {parsed.skipped.length > 0 ? (
            <p className="text-xs text-[var(--red)]">
              {parsed.skipped.length} ligne{parsed.skipped.length > 1 ? "s" : ""} ignorée
              {parsed.skipped.length > 1 ? "s" : ""} :{" "}
              {parsed.skipped
                .slice(0, 4)
                .map((s) => `ligne ${s.line} (${s.reason})`)
                .join(", ")}
              {parsed.skipped.length > 4 ? "…" : ""}
            </p>
          ) : null}

          {parsed.rows.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-xs">
                <thead>
                  <tr className="text-left text-[var(--text-mute)]">
                    {previewColumns.map((c) => (
                      <th key={c.field} className="pb-2 font-normal">
                        {c.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {parsed.rows.slice(0, PREVIEW_ROWS).map((row, i) => (
                    <tr key={i} className="border-t border-[var(--border)]">
                      {previewColumns.map((c) => {
                        const value = row[c.field];
                        const display =
                          value == null
                            ? "—"
                            : c.kind === "duration"
                              ? mmss(value as number)
                              : String(value);
                        return (
                          <td key={c.field} className="font-data py-2">
                            {display}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
              {parsed.rows.length > PREVIEW_ROWS ? (
                <p className="mt-2 text-xs text-[var(--text-faint)]">
                  … et {parsed.rows.length - PREVIEW_ROWS} autres.
                </p>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}

      <Segmented
        label="Match cible"
        options={[
          { value: "new", label: "Nouveau match" },
          { value: "existing", label: "Match existant" },
        ]}
        value={mode}
        onChange={setMode}
      />

      {mode === "existing" ? (
        games.length === 0 ? (
          <p className="text-sm text-[var(--text-faint)]">Aucun match en base.</p>
        ) : (
          <Segmented
            label="Match"
            options={games.map((g) => ({ value: g.id, label: g.label }))}
            value={gameId}
            onChange={setGameId}
          />
        )
      ) : (
        <div className="space-y-4">
          <TextField
            label="Identifiant du match"
            placeholder="IMU-B-H2026-S08"
            value={meta.id}
            onChange={(e) => setMeta({ ...meta, id: e.target.value })}
          />
          <div className="grid grid-cols-2 gap-4">
            <TextField
              label="Date"
              type="date"
              value={meta.playedOn}
              onChange={(e) => setMeta({ ...meta, playedOn: e.target.value })}
            />
            <NumberField
              label="Semaine"
              value={meta.weekNo}
              onChange={(e) => setMeta({ ...meta, weekNo: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            {/* Une coquille créerait une saison distincte en silence : les
                valeurs déjà en base sont proposées. */}
            <div>
              <TextField
                label="Saison"
                placeholder="Hiver 2026"
                list="saisons-connues"
                hint="C'est elle qui sépare les saisons à l'écran."
                value={meta.season}
                onChange={(e) => setMeta({ ...meta, season: e.target.value })}
              />
              <datalist id="saisons-connues">
                {seasons.map((s) => (
                  <option key={s} value={s} />
                ))}
              </datalist>
            </div>
            <TextField
              label="Calibre"
              placeholder="B"
              value={meta.calibre}
              onChange={(e) => setMeta({ ...meta, calibre: e.target.value })}
            />
          </div>
          <TextField
            label="Adversaire"
            value={meta.opponent}
            onChange={(e) => setMeta({ ...meta, opponent: e.target.value })}
          />
          <Segmented
            label="Lieu"
            options={[
              { value: "home", label: "Domicile" },
              { value: "away", label: "Extérieur" },
            ]}
            value={isHome ? "home" : "away"}
            onChange={(v) => setIsHome(v === "home")}
          />
          <div className="grid grid-cols-2 gap-4">
            <NumberField
              label="Buts pour"
              value={meta.scoreFor}
              onChange={(e) => setMeta({ ...meta, scoreFor: e.target.value })}
            />
            <NumberField
              label="Buts contre"
              value={meta.scoreAgainst}
              onChange={(e) => setMeta({ ...meta, scoreAgainst: e.target.value })}
            />
          </div>
          <TextField
            label="URL de la vidéo"
            placeholder="https://youtu.be/…"
            hint="Active les liens vers le timestamp de chaque présence."
            value={meta.videoUrl}
            onChange={(e) => setMeta({ ...meta, videoUrl: e.target.value })}
          />
        </div>
      )}

      <Toggle
        label="Remplacer les présences déjà enregistrées pour ce match"
        checked={replace}
        onChange={setReplace}
        hint="Sinon les nouvelles lignes s'ajoutent à celles qui existent."
      />

      {result ? (
        <div
          className={`rounded-lg border px-4 py-3 text-sm ${
            result.ok
              ? "border-[var(--primary-dim)]/50 bg-[var(--primary-dim)]/10 text-[var(--primary)]"
              : "border-[var(--red)]/40 bg-[var(--red)]/10 text-[var(--red)]"
          }`}
        >
          {result.message}
          {result.fieldErrors ? (
            <ul className="mt-2 space-y-1 text-xs text-[var(--text-mute)]">
              {Object.entries(result.fieldErrors).map(([field, messages]) => (
                <li key={field}>
                  <span className="font-data">{field}</span> — {messages[0]}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}

      <button
        type="button"
        onClick={submit}
        disabled={pending || !parsed || parsed.rows.length === 0}
        className="w-full rounded-lg border border-[var(--primary-dim)] bg-[var(--primary-dim)]/20 px-4 py-3 font-medium text-[var(--primary)] transition-colors duration-[120ms] hover:bg-[var(--primary-dim)]/30 disabled:cursor-not-allowed disabled:opacity-40"
      >
        {pending
          ? "Import en cours…"
          : `Importer ${parsed ? `${parsed.rows.length} présences` : ""}`}
      </button>

      <p className="text-xs leading-relaxed text-[var(--text-faint)]">
        Les heures de début et de fin ne sont pas importées : le CSV ne porte que
        l&apos;heure murale, sans date fiable. Les durées, elles, le sont.
      </p>
    </div>
  );
}
