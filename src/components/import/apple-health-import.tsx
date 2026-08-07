"use client";

import Link from "next/link";
import { useCallback, useRef, useState } from "react";

import { Aggregator, ExportScanner, preferredSource } from "@/lib/health-import/apple-health";
import { CATEGORY_LABEL, CATEGORY_ORDER, METRIC_BY_KEY, type Category } from "@/lib/health-import/catalog";
import { toMetricRows } from "@/lib/health-import/rows";
import { findHealthExport, listZipEntries, openZipEntry } from "@/lib/health-import/zip";
import {
  finishImport,
  pushMetrics,
  pushSleep,
  pushWorkouts,
  startImport,
} from "@/app/importer/actions";

/**
 * Lecture du fichier dans le navigateur.
 *
 * L'export ne monte pas sur le serveur : il est lu depuis le disque, agrégé
 * ici, et seul le résultat quotidien part. Un export de 800 Mo devient
 * quelques centaines de kilo-octets, et le fichier brut ne quitte jamais la
 * machine.
 */

type Phase = "idle" | "reading" | "writing" | "done" | "error";

interface CategoryTally {
  category: Category;
  metrics: { key: string; label: string; days: number; unit: string }[];
}

interface Summary {
  recordsSeen: number;
  days: number;
  firstDay: string | null;
  lastDay: string | null;
  metricsWritten: number;
  nights: number;
  workouts: number;
  byCategory: CategoryTally[];
  unmapped: { type: string; count: number }[];
  excluded: { type: string; reason: string; count: number }[];
  badUnits: { type: string; unit: string; count: number }[];
  sources: string[];
}

const CHUNK = 1200;
const nf = new Intl.NumberFormat("fr-CA");

export function AppleHealthImport() {
  const [phase, setPhase] = useState<Phase>("idle");
  const [progress, setProgress] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [summary, setSummary] = useState<Summary | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const run = useCallback(async (file: File) => {
    setPhase("reading");
    setError(null);
    setSummary(null);
    setProgress("Ouverture du fichier…");

    try {
      let stream: ReadableStream<Uint8Array>;

      if (file.name.toLowerCase().endsWith(".zip")) {
        const entries = await listZipEntries(file);
        const entry = findHealthExport(entries);
        if (!entry) {
          throw new Error(
            "Cette archive ne contient pas d'export.xml. Vérifie qu'il s'agit bien de " +
              "l'export d'Apple Santé et non d'un autre ZIP.",
          );
        }
        setProgress(
          `Décompression de ${entry.name} (${nf.format(Math.round(entry.uncompressedSize / 1e6))} Mo)…`,
        );
        stream = await openZipEntry(file, entry);
      } else {
        stream = file.stream() as ReadableStream<Uint8Array>;
      }

      const scanner = new ExportScanner();
      const agg = new Aggregator();
      // `TextDecoderStream` accepte des `BufferSource` ; sa signature typée est
      // plus large que `ReadableStream<Uint8Array>` et ne s'unifie pas.
      const reader = stream
        .pipeThrough(
          new TextDecoderStream() as unknown as ReadableWritablePair<string, Uint8Array>,
        )
        .getReader();
      let exportDate: string | null = null;

      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        if (exportDate == null) {
          const m = /<ExportDate\s+value="(\d{4}-\d{2}-\d{2})/.exec(value);
          if (m) exportDate = m[1];
        }
        const found = scanner.push(value);
        agg.add(found.records);
        agg.addWorkouts(found.workouts);
        if (agg.recordsSeen % 50_000 < 3_000) {
          setProgress(`${nf.format(agg.recordsSeen)} enregistrements lus…`);
        }
      }
      const rest = scanner.flush();
      agg.add(rest.records);
      agg.addWorkouts(rest.workouts);

      const result = agg.result();
      const metricRows = toMetricRows(result);
      if (metricRows.length === 0 && result.sleep.length === 0 && result.workouts.length === 0) {
        throw new Error(
          `Aucune donnée exploitable dans ce fichier (${nf.format(result.recordsSeen)} ` +
            "enregistrements lus). Vérifie qu'il s'agit bien de l'export d'Apple Santé.",
        );
      }

      setPhase("writing");
      const batch = await startImport(exportDate);
      if (!batch.ok || !batch.batchId) throw new Error(batch.message);

      // Écriture par lots : cinq ans dépassent la limite de corps d'une
      // Server Action, et un lot permet d'annoncer une progression honnête.
      const send = async <T,>(
        rows: T[],
        label: string,
        fn: (chunk: T[]) => Promise<{ ok: boolean; message: string; written: number; skipped: number }>,
      ) => {
        let written = 0;
        let skipped = 0;
        for (let i = 0; i < rows.length; i += CHUNK) {
          const res = await fn(rows.slice(i, i + CHUNK));
          if (!res.ok) throw new Error(res.message);
          written += res.written;
          skipped += res.skipped;
          setProgress(
            `${label} · ${nf.format(Math.min(i + CHUNK, rows.length))} / ${nf.format(rows.length)}`,
          );
        }
        return { written, skipped };
      };

      const metricsRes = await send(metricRows, "Mesures", pushMetrics);
      await send(result.sleep, "Sommeil", pushSleep);
      await send(result.workouts, "Séances", pushWorkouts);

      const days = [...new Set(metricRows.map((r) => r.day))].sort();
      const sources = [
        ...new Set(
          result.values
            .map((v) => preferredSource(v.sources))
            .filter((s): s is string => s != null),
        ),
      ].sort();

      // Le décompte par famille : c'est ce qui répond à « qu'est-ce qui a été
      // importé, au juste ». Un total de 40 000 valeurs ne le dit pas.
      const perMetric = new Map<string, number>();
      for (const r of metricRows) perMetric.set(r.metric, (perMetric.get(r.metric) ?? 0) + 1);

      const byCategory: CategoryTally[] = CATEGORY_ORDER.map((category) => ({
        category,
        metrics: [...perMetric.entries()]
          .map(([key, days]) => ({ key, days, metric: METRIC_BY_KEY.get(key) }))
          .filter((m) => m.metric?.category === category)
          .map((m) => ({
            key: m.key,
            label: m.metric!.label,
            unit: m.metric!.unit,
            days: m.days,
          }))
          .sort((a, b) => b.days - a.days),
      })).filter((c) => c.metrics.length > 0);

      await finishImport({
        batchId: batch.batchId,
        recordsSeen: result.recordsSeen,
        daysWritten: days.length,
        firstDay: days[0] ?? null,
        lastDay: days[days.length - 1] ?? null,
        unmapped: result.unmapped,
        badUnits: result.badUnits,
      });

      setSummary({
        recordsSeen: result.recordsSeen,
        days: days.length,
        firstDay: days[0] ?? null,
        lastDay: days[days.length - 1] ?? null,
        metricsWritten: metricsRes.written,
        nights: result.sleep.length,
        workouts: result.workouts.length,
        byCategory,
        unmapped: result.unmapped,
        excluded: result.excluded,
        badUnits: result.badUnits,
        sources,
      });
      setPhase("done");
      setProgress("");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setPhase("error");
      setProgress("");
    }
  }, []);

  const busy = phase === "reading" || phase === "writing";

  return (
    <div className="space-y-4">
      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          const file = e.dataTransfer.files[0];
          if (file && !busy) void run(file);
        }}
        className="rounded-xl border border-dashed border-[var(--border)] p-8 text-center"
      >
        <p className="text-sm text-[var(--text-mute)]">
          Dépose <span className="font-data">export.zip</span> ici, ou
        </p>
        <button
          type="button"
          disabled={busy}
          onClick={() => inputRef.current?.click()}
          className="mt-3 rounded-lg border border-[var(--border)] px-4 py-2 text-sm transition-colors duration-[120ms] hover:border-[var(--primary)] disabled:opacity-40"
        >
          Choisir un fichier
        </button>
        <input
          ref={inputRef}
          type="file"
          accept=".zip,.xml"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void run(file);
            e.target.value = "";
          }}
        />
        <p className="mt-4 text-xs leading-relaxed text-[var(--text-faint)]">
          Le fichier est lu sur ta machine et n&apos;est jamais téléversé. Seul
          l&apos;agrégat quotidien — quelques centaines de kilo-octets — est enregistré.
        </p>
      </div>

      {busy ? (
        <p className="font-data text-xs text-[var(--text-mute)]">
          {phase === "reading" ? "Lecture" : "Écriture"} · {progress}
        </p>
      ) : null}

      {error ? (
        <div className="rounded-lg border border-[var(--red)] p-4">
          <p className="text-sm text-[var(--red)]">{error}</p>
        </div>
      ) : null}

      {summary ? <ImportSummary summary={summary} /> : null}
    </div>
  );
}

function ImportSummary({ summary }: { summary: Summary }) {
  const metricCount = summary.byCategory.reduce((a, c) => a + c.metrics.length, 0);

  return (
    <div className="space-y-5 rounded-xl border border-[var(--primary-dim)] p-5">
      <div>
        <p className="font-display text-sm tracking-wide uppercase">Import terminé</p>
        <p className="mt-1 text-sm text-[var(--text-mute)]">
          {nf.format(metricCount)} mesures distinctes sur {nf.format(summary.days)} journées,
          du {summary.firstDay} au {summary.lastDay}.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Stat label="Enregistrements lus" value={nf.format(summary.recordsSeen)} />
        <Stat label="Valeurs archivées" value={nf.format(summary.metricsWritten)} />
        <Stat label="Nuits" value={nf.format(summary.nights)} />
        <Stat label="Séances" value={nf.format(summary.workouts)} />
      </div>

      {summary.sources.length > 0 ? (
        <p className="font-data text-xs text-[var(--text-mute)]">
          Sources : {summary.sources.join(", ")}
        </p>
      ) : null}

            {/* Le détail par famille : c'est ce qui répond vraiment à « qu'a-t-on importé ». */}
      <div className="space-y-4">
        {summary.byCategory.map((c) => (
          <div key={c.category}>
            <p className="text-[10px] tracking-wide text-[var(--text-faint)] uppercase">
              {CATEGORY_LABEL[c.category]}
            </p>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
              {c.metrics.map((m) => (
                <span key={m.key} className="text-xs text-[var(--text-mute)]">
                  {m.label}{" "}
                  <span className="font-data text-[var(--text-faint)]">
                    {nf.format(m.days)} j
                  </span>
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>

      <Link
        href="/sante"
        className="inline-block rounded-lg border border-[var(--primary)] px-4 py-2 text-sm text-[var(--primary)] transition-colors duration-[120ms] hover:bg-[var(--primary)] hover:text-black"
      >
        Voir les données →
      </Link>

      {summary.badUnits.length > 0 ? (
        <div className="rounded-lg border border-[var(--amber)] p-4">
          <p className="text-xs text-[var(--amber)]">
            {summary.badUnits.length} type
            {summary.badUnits.length > 1 ? "s" : ""} écarté
            {summary.badUnits.length > 1 ? "s" : ""} : unité inconnue. Les retenir telles
            quelles aurait donné des valeurs fausses d&apos;apparence normale.
          </p>
          <ul className="mt-2 space-y-1">
            {summary.badUnits.slice(0, 10).map((u) => (
              <li key={`${u.type}-${u.unit}`} className="font-data text-[11px] text-[var(--text-faint)]">
                {u.type.replace(/^HK\w*TypeIdentifier/, "")} en « {u.unit} » ·{" "}
                {nf.format(u.count)}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {summary.unmapped.length > 0 ? (
        <details>
          <summary className="cursor-pointer text-xs text-[var(--text-mute)]">
            {summary.unmapped.length} types présents dans l&apos;export que BaseLine ne lit
            pas encore
          </summary>
          <ul className="mt-2 space-y-1">
            {summary.unmapped.slice(0, 60).map((u) => (
              <li key={u.type} className="font-data text-[11px] text-[var(--text-faint)]">
                {u.type.replace(/^HK\w*TypeIdentifier/, "")} · {nf.format(u.count)}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-[var(--text-faint)]">
            Rien n&apos;a été perdu : le fichier reste sur ta machine, et cette liste dit
            quoi ajouter ensuite.
          </p>
        </details>
      ) : null}

      {/* Distinct des non-catalogués : ceux-là sont identifiés et écartés pour
          une raison qui tient — l'écran la donne au lieu de les redemander. */}
      {summary.excluded.length > 0 ? (
        <details>
          <summary className="cursor-pointer text-xs text-[var(--text-mute)]">
            {summary.excluded.length} type{summary.excluded.length > 1 ? "s" : ""} écarté
            {summary.excluded.length > 1 ? "s" : ""} volontairement
          </summary>
          <ul className="mt-2 space-y-1">
            {summary.excluded.map((e) => (
              <li key={e.type} className="text-[11px] leading-relaxed text-[var(--text-faint)]">
                <span className="font-data">{e.type.replace(/^HK\w*TypeIdentifier|^HKDataType/, "")}</span>{" "}
                · {nf.format(e.count)} — {e.reason}
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </div>
  );
}

function Stat({
  label,
  value,
  tone = "default",
}: {
  label: string;
  value: string;
  tone?: "default" | "amber";
}) {
  return (
    <div>
      <p className="text-[10px] tracking-wide text-[var(--text-faint)] uppercase">{label}</p>
      <p className={`font-data mt-1 text-lg ${tone === "amber" ? "text-[var(--amber)]" : ""}`}>
        {value}
      </p>
    </div>
  );
}
