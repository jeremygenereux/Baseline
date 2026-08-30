"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";

import { syncNow } from "@/app/importer/withings-actions";
import { pushZozoScans } from "@/app/importer/actions";
import { uploadMesh } from "@/app/profil/actions";
import { useAppleImport } from "@/components/import/use-apple-import";
import { parseZozoCsv } from "@/lib/health-import/zozo";
import { daysBetween } from "@/lib/series";
import type { SourceFreshness } from "@/lib/data/bilan-flow";

/**
 * La scène « Sources » : le bilan commence par mettre les données à jour.
 *
 * Chaque application a sa carte et sa fraîcheur — « dernière donnée il y a
 * N jours » dit s'il vaut la peine de connecter avant la revue. Il n'y a pas
 * d'intégration temps réel, et c'est assumé : Apple se dépose en fichier,
 * Withings se synchronise, ZOZO et le labo passent par leurs écrans.
 *
 * L'orbe : pendant l'import, une sphère de lumière grossit au rythme de la
 * progression réelle — les octets lus, les lots acquittés — et remplit
 * l'écran quand tout est écrit. Du théâtre, mais indexé sur du vrai.
 *
 * Après un import réussi, `router.refresh()` recharge les données serveur :
 * les modules qui suivent liront la semaine fraîchement importée, sans
 * quitter le parcours.
 */

const LABELS: Record<SourceFreshness["key"], { name: string; how: string }> = {
  apple: { name: "Apple Santé", how: "export.zip — déposé ici, lu sur ta machine" },
  withings: { name: "Withings", how: "synchronisation par API" },
  zozo: { name: "ZOZO Fit", how: "Scans.csv (mensurations) et .obj (maillage) — déposés ici" },
  labo: { name: "Laboratoire", how: "bilan sanguin ou CPET, en saisie guidée" },
};

export function SourcesScene({
  sources,
  today,
}: {
  sources: SourceFreshness[];
  today: string;
}) {
  const router = useRouter();
  const apple = useAppleImport();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [withingsMsg, setWithingsMsg] = useState<string | null>(null);
  const [syncing, startSync] = useTransition();
  const [zozoMsg, setZozoMsg] = useState<string | null>(null);
  const [zozoBusy, startZozo] = useTransition();
  const [zozoDragging, setZozoDragging] = useState(false);
  const zozoInput = useRef<HTMLInputElement>(null);
  const refreshed = useRef(false);

  // Un seul rafraîchissement : les modules relisent la base une fois l'import
  // écrit, et la position dans le parcours survit au refresh — l'état client
  // de BilanFlow n'est pas remonté par un rendu serveur.
  useEffect(() => {
    if (apple.phase === "done" && !refreshed.current) {
      refreshed.current = true;
      router.refresh();
    }
  }, [apple.phase, router]);

  const busy = apple.phase === "reading" || apple.phase === "writing";
  const freshOf = (key: SourceFreshness["key"]) =>
    sources.find((s) => s.key === key) ?? { key, lastDay: null, lastActionAt: null };

  // CSV → scans parsés côté client ; .obj → l'action d'upload de maillage
  // existante (avec sa vérification de hauteur contre le profil).
  const onZozoFile = (file: File) => {
    setZozoMsg(null);
    const name = file.name.toLowerCase();
    if (name.endsWith(".csv")) {
      startZozo(async () => {
        const text = await file.text();
        const { scans, unit, skipped } = parseZozoCsv(text);
        if (scans.length === 0) {
          setZozoMsg(skipped[0]?.reason ?? "Rien d'exploitable dans ce fichier.");
          return;
        }
        const res = await pushZozoScans(scans);
        setZozoMsg(
          res.ok
            ? `${res.message}${unit === "imperial" ? " Converti des pouces et livres en SI." : ""}${skipped.length > 0 ? ` ${skipped.length} ligne(s) écartée(s).` : ""}`
            : res.message,
        );
        if (res.ok) router.refresh();
      });
    } else if (name.endsWith(".obj")) {
      startZozo(async () => {
        const form = new FormData();
        form.set("file", file);
        form.set("capturedOn", today);
        form.set("source", "zozofit");
        const res = await uploadMesh(form);
        setZozoMsg(res.message);
        if (res.ok) router.refresh();
      });
    } else {
      setZozoMsg("Formats acceptés : Scans.csv ou un maillage .obj de ZOZO Fit.");
    }
  };

  const age = (day: string | null) =>
    day == null
      ? "jamais"
      : daysBetween(day, today) === 0
        ? "aujourd'hui"
        : `il y a ${daysBetween(day, today)} j`;

  return (
    <div className="relative space-y-5">
      {/* L'orbe — grossit avec la fraction réelle, remplit l'écran à la fin. */}
      <div
        aria-hidden
        className="pointer-events-none fixed top-1/2 left-1/2 -z-0 h-40 w-40 rounded-full"
        style={{
          background:
            "radial-gradient(circle, rgba(0,232,123,0.32) 0%, rgba(0,232,123,0.10) 55%, transparent 72%)",
          transform: `translate(-50%, -50%) scale(${
            apple.phase === "done" ? 16 : busy ? 0.6 + apple.fraction * 4.4 : 0
          })`,
          opacity: apple.phase === "done" ? 0 : busy ? 0.9 : 0,
          transition:
            apple.phase === "done"
              ? "transform 900ms cubic-bezier(0.22, 1, 0.36, 1), opacity 1400ms ease 300ms"
              : "transform 600ms cubic-bezier(0.22, 1, 0.36, 1), opacity 400ms ease",
        }}
      />

      <div className="relative">
        <h2 className="font-display text-3xl tracking-tight">Tes sources</h2>
        <p className="mt-2 text-sm leading-relaxed text-[var(--text-mute)]">
          Mets à jour avant la revue : les modules liront ce que tu déposes ici,
          sans quitter le bilan. Tout se saute — des données d&apos;hier valent mieux
          qu&apos;un bilan reporté.
        </p>
      </div>

      {/* Apple — la zone de dépôt est la carte elle-même. */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          const file = e.dataTransfer.files[0];
          if (file && !busy) void apple.run(file);
        }}
        className="card relative p-5 transition-shadow duration-[160ms]"
        style={
          dragging
            ? { borderColor: "var(--primary)", boxShadow: "0 14px 44px -14px var(--glow-strong)" }
            : undefined
        }
      >
        <SourceHeader
          name={LABELS.apple.name}
          how={LABELS.apple.how}
          freshness={age(freshOf("apple").lastDay)}
          stale={freshOf("apple").lastDay == null || daysBetween(freshOf("apple").lastDay!, today) > 7}
        />

        {apple.phase === "done" && apple.summary ? (
          <p className="mt-3 text-sm leading-relaxed text-[var(--primary)]">
            {new Intl.NumberFormat("fr-CA").format(apple.summary.metricsWritten)} valeurs ·{" "}
            {apple.summary.days} journées · {apple.summary.nights} nuits ·{" "}
            {apple.summary.workouts} séances — la revue lit maintenant ces données.
          </p>
        ) : busy ? (
          <div className="mt-3">
            <div className="bilan-rail">
              <span style={{ width: `${Math.round(apple.fraction * 100)}%` }} />
            </div>
            <p className="font-data mt-2 text-xs text-[var(--text-mute)]">
              {apple.phase === "reading" ? "Lecture" : "Écriture"} · {apple.progress}
            </p>
          </div>
        ) : (
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="rounded-lg border border-[var(--primary-dim)] bg-[var(--primary-dim)]/15 px-4 py-2 text-sm text-[var(--primary)] transition-colors duration-[120ms] hover:bg-[var(--primary-dim)]/30"
            >
              Déposer export.zip
            </button>
            <span className="text-xs text-[var(--text-faint)]">
              ou glisse le fichier sur cette carte — il ne quitte jamais ta machine
            </span>
            <input
              ref={inputRef}
              type="file"
              accept=".zip,.xml"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void apple.run(file);
                e.target.value = "";
              }}
            />
          </div>
        )}

        {apple.error ? (
          <p className="mt-3 text-xs leading-relaxed text-[var(--red)]">{apple.error}</p>
        ) : null}
      </div>

      {/* Withings — un bouton, l'API fait le reste. */}
      <div className="card p-5">
        <SourceHeader
          name={LABELS.withings.name}
          how={LABELS.withings.how}
          freshness={age(freshOf("withings").lastDay)}
          stale={
            freshOf("withings").lastDay == null ||
            daysBetween(freshOf("withings").lastDay!, today) > 7
          }
        />
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={syncing}
            onClick={() => {
              setWithingsMsg(null);
              startSync(async () => {
                const res = await syncNow();
                setWithingsMsg(res.message);
                if (res.ok) router.refresh();
              });
            }}
            className="rounded-lg border border-[var(--border)] px-4 py-2 text-sm transition-colors duration-[120ms] hover:border-[var(--primary)] disabled:opacity-40"
          >
            {syncing ? "Synchronisation…" : "Synchroniser"}
          </button>
          {withingsMsg ? (
            <span className="text-xs leading-relaxed text-[var(--text-mute)]">{withingsMsg}</span>
          ) : null}
        </div>
      </div>

      {/* ZOZO — la carte accepte le CSV des mensurations et le maillage .obj. */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setZozoDragging(true);
        }}
        onDragLeave={() => setZozoDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setZozoDragging(false);
          const file = e.dataTransfer.files[0];
          if (file && !zozoBusy) onZozoFile(file);
        }}
        className="card relative p-5 transition-shadow duration-[160ms]"
        style={
          zozoDragging
            ? { borderColor: "var(--primary)", boxShadow: "0 14px 44px -14px var(--glow-strong)" }
            : undefined
        }
      >
        <SourceHeader
          name={LABELS.zozo.name}
          how={LABELS.zozo.how}
          freshness={age(freshOf("zozo").lastDay)}
          stale={
            freshOf("zozo").lastDay == null || daysBetween(freshOf("zozo").lastDay!, today) > 45
          }
        />
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={zozoBusy}
            onClick={() => zozoInput.current?.click()}
            className="rounded-lg border border-[var(--border)] px-4 py-2 text-sm transition-colors duration-[120ms] hover:border-[var(--primary)] disabled:opacity-40"
          >
            {zozoBusy ? "Import…" : "Déposer Scans.csv ou .obj"}
          </button>
          {zozoMsg ? (
            <span className="text-xs leading-relaxed text-[var(--text-mute)]">{zozoMsg}</span>
          ) : null}
          <input
            ref={zozoInput}
            type="file"
            accept=".csv,.obj"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onZozoFile(file);
              e.target.value = "";
            }}
          />
        </div>
      </div>

      {/* Le labo passe par la saisie guidée — pas d'import de PDF pour l'instant. */}
      <Link href="/saisir?f=blood&bilan=1" className="card card--interactive block p-5">
        <SourceHeader
          name={LABELS.labo.name}
          how={LABELS.labo.how}
          freshness={age(freshOf("labo").lastDay)}
          stale={
            freshOf("labo").lastDay == null || daysBetween(freshOf("labo").lastDay!, today) > 90
          }
        />
      </Link>

      <p className="text-xs leading-relaxed text-[var(--text-faint)]">
        MyJumpLab arrive — le CSV se déposera ici comme l&apos;export Apple. En attendant,
        le saut CMJ se saisit dans son test guidé.
      </p>
    </div>
  );
}

function SourceHeader({
  name,
  how,
  freshness,
  stale,
}: {
  name: string;
  how: string;
  freshness: string;
  stale: boolean;
}) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <div>
        <p className="text-base">{name}</p>
        <p className="mt-0.5 text-xs text-[var(--text-faint)]">{how}</p>
      </div>
      <p
        className="font-data shrink-0 text-[11px]"
        style={{ color: stale ? "var(--amber)" : "var(--text-mute)" }}
      >
        {freshness}
      </p>
    </div>
  );
}
