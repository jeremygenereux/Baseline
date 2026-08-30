"use client";

import Link from "next/link";
import { useRef } from "react";

import {
  useAppleImport,
  type ImportSummary as Summary,
} from "@/components/import/use-apple-import";
import { CATEGORY_LABEL } from "@/lib/health-import/catalog";

/**
 * L'écran d'import de `/importer`.
 *
 * La mécanique vit dans `useAppleImport`, partagée avec la scène « Sources »
 * du bilan — ici, seulement la zone de dépôt et le compte rendu détaillé.
 */

const nf = new Intl.NumberFormat("fr-CA");

export function AppleHealthImport() {
  const { phase, progress, error, summary, run } = useAppleImport();
  const inputRef = useRef<HTMLInputElement>(null);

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
