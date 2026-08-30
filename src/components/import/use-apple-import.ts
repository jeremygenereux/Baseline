"use client";

import { useCallback, useState } from "react";

import { Aggregator, ExportScanner, preferredSource } from "@/lib/health-import/apple-health";
import { CATEGORY_ORDER, METRIC_BY_KEY, type Category } from "@/lib/health-import/catalog";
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
 * La mécanique de l'import Apple, sortie de son écran.
 *
 * Deux endroits en ont besoin — la page `/importer` et la scène « Sources »
 * du bilan — et dupliquer un pipeline de lecture en flux serait la meilleure
 * façon qu'ils divergent. Le fichier ne quitte jamais la machine : lu ici,
 * agrégé ici, seul le quotidien part au serveur.
 *
 * `fraction` est une progression honnête, pas une barre qui ment : la lecture
 * suit les octets décompressés consommés (l'archive annonce sa taille), et
 * l'écriture suit les lots réellement acquittés par le serveur. Quand la
 * taille est inconnue (un `.xml` nu), la fraction reste nulle pendant la
 * lecture plutôt que d'inventer un rythme.
 */

export type ImportPhase = "idle" | "reading" | "writing" | "done" | "error";

export interface CategoryTally {
  category: Category;
  metrics: { key: string; label: string; days: number; unit: string }[];
}

export interface ImportSummary {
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
/** Part du trajet attribuée à la lecture ; l'écriture prend le reste. */
const READ_SHARE = 0.7;
const nf = new Intl.NumberFormat("fr-CA");

export function useAppleImport() {
  const [phase, setPhase] = useState<ImportPhase>("idle");
  const [progress, setProgress] = useState("");
  const [fraction, setFraction] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [summary, setSummary] = useState<ImportSummary | null>(null);

  const reset = useCallback(() => {
    setPhase("idle");
    setProgress("");
    setFraction(0);
    setError(null);
    setSummary(null);
  }, []);

  const run = useCallback(async (file: File) => {
    setPhase("reading");
    setError(null);
    setSummary(null);
    setFraction(0);
    setProgress("Ouverture du fichier…");

    try {
      let stream: ReadableStream<Uint8Array>;
      let uncompressedSize: number | null = null;

      if (file.name.toLowerCase().endsWith(".zip")) {
        const entries = await listZipEntries(file);
        const entry = findHealthExport(entries);
        if (!entry) {
          throw new Error(
            "Cette archive ne contient pas d'export.xml. Vérifie qu'il s'agit bien de " +
              "l'export d'Apple Santé et non d'un autre ZIP.",
          );
        }
        uncompressedSize = entry.uncompressedSize;
        setProgress(
          `Décompression de ${entry.name} (${nf.format(Math.round(entry.uncompressedSize / 1e6))} Mo)…`,
        );
        stream = await openZipEntry(file, entry);
      } else {
        uncompressedSize = file.size;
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
      let charsRead = 0;

      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        if (exportDate == null) {
          const m = /<ExportDate\s+value="(\d{4}-\d{2}-\d{2})/.exec(value);
          if (m) exportDate = m[1];
        }
        // L'export est de l'ASCII à de rares accents près : les caractères
        // approchent les octets d'assez près pour une jauge.
        charsRead += value.length;
        if (uncompressedSize) {
          setFraction(READ_SHARE * Math.min(1, charsRead / uncompressedSize));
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
      const totalRows = metricRows.length + result.sleep.length + result.workouts.length;
      let sentRows = 0;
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
          sentRows += Math.min(CHUNK, rows.length - i);
          setFraction(READ_SHARE + (1 - READ_SHARE) * (sentRows / Math.max(1, totalRows)));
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
      setFraction(1);
      setPhase("done");
      setProgress("");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setPhase("error");
      setProgress("");
    }
  }, []);

  return { phase, progress, fraction, error, summary, run, reset };
}
