"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import { savePanel, uploadLabReport, type PanelResult } from "@/app/biologie/actions";
import { NumberField, TextField, Toggle } from "@/components/ui/form-controls";
import { Wizard, type WizardStep } from "@/components/ui/wizard";
import { deviationFlag, FLAG_LABELS, type DeviationFlag } from "@/lib/rules/biology";
import { localDateValue, toNumber } from "@/lib/schemas/form-utils";
import { fr } from "@/lib/rules/validity";

/**
 * Saisie d'un bilan sanguin.
 *
 * Quarante-quatre marqueurs possibles : la liste se filtre, et seuls les
 * marqueurs renseignés sont enregistrés. Un marqueur vide n'est pas un zéro,
 * il n'a pas été dosé.
 *
 * L'indicateur d'écart du §7.1 se calcule à la frappe, avec la plage saisie
 * si elle l'est — c'est celle du rapport qui fait foi.
 */

export interface CatalogEntry {
  code: string;
  label: string;
  category: string;
  unit: string | null;
  refLow: number | null;
  refHigh: number | null;
}

interface Draft {
  value: string;
  refLow: string;
  refHigh: string;
  labFlag: string;
}

const FLAG_STYLE: Record<DeviationFlag, string> = {
  XB: "text-[var(--red)]",
  XH: "text-[var(--red)]",
  CB: "text-[var(--red)]",
  AB: "text-[var(--amber)]",
  N: "text-[var(--primary)]",
  AH: "text-[var(--amber)]",
  CH: "text-[var(--red)]",
};

export function BloodForm({
  catalog,
  kind = "blood",
}: {
  catalog: CatalogEntry[];
  kind?: "blood" | "cpet";
}) {
  const router = useRouter();
  const [drawnOn, setDrawnOn] = useState(localDateValue());
  const [lab, setLab] = useState("");
  const [orderedBy, setOrderedBy] = useState("");
  const [fasting, setFasting] = useState(true);
  const [notes, setNotes] = useState("");
  const [protocol, setProtocol] = useState("");
  const [query, setQuery] = useState("");
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [result, setResult] = useState<PanelResult | null>(null);
  const [pending, startTransition] = useTransition();
  const fileInput = useRef<HTMLInputElement>(null);

  const EMPTY_DRAFT: Draft = { value: "", refLow: "", refHigh: "", labFlag: "" };

  function update(code: string, patch: Partial<Draft>) {
    setDrafts((d) => ({
      ...d,
      [code]: { ...EMPTY_DRAFT, ...d[code], ...patch },
    }));
  }

  const filled = useMemo(
    () => Object.entries(drafts).filter(([, d]) => d.value.trim() !== ""),
    [drafts],
  );

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matching = q
      ? catalog.filter(
          (c) =>
            c.label.toLowerCase().includes(q) ||
            c.category.toLowerCase().includes(q) ||
            c.code.includes(q),
        )
      : catalog;
    // Les marqueurs déjà renseignés restent visibles même hors recherche.
    const filledCodes = new Set(filled.map(([code]) => code));
    return catalog.filter((c) => matching.includes(c) || filledCodes.has(c.code));
  }, [catalog, query, filled]);

  const byCategory = useMemo(() => {
    const map = new Map<string, CatalogEntry[]>();
    for (const c of visible) {
      const list = map.get(c.category) ?? [];
      list.push(c);
      map.set(c.category, list);
    }
    return [...map.entries()];
  }, [visible]);

  function flagFor(entry: CatalogEntry, draft: Draft | undefined): DeviationFlag | null {
    const value = toNumber(draft?.value ?? "");
    if (value == null) return null;
    // La plage saisie prime : c'est celle du rapport.
    const low = toNumber(draft?.refLow ?? "") ?? entry.refLow;
    const high = toNumber(draft?.refHigh ?? "") ?? entry.refHigh;
    return deviationFlag(value, { low, high });
  }

  function submit() {
    setResult(null);
    startTransition(async () => {
      const res = await savePanel({
        kind,
        protocol: protocol || null,
        performedBy: null,
        drawnOn,
        lab: lab || null,
        orderedBy: orderedBy || null,
        fasting,
        notes: notes || null,
        results: filled.map(([code, d]) => ({
          code,
          value: d.value,
          unit: catalog.find((c) => c.code === code)?.unit ?? null,
          refLow: d.refLow,
          refHigh: d.refHigh,
          labFlag: d.labFlag || null,
        })),
      });
      setResult(res);

      const file = fileInput.current?.files?.[0];
      if (res.ok && res.panelId && file) {
        const form = new FormData();
        form.set("file", file);
        form.set("panelId", res.panelId);
        const upload = await uploadLabReport(form);
        if (!upload.ok) setResult(upload);
      }
      if (res.ok) router.refresh();
    });
  }

  /** Un marqueur, rendu identiquement quelle que soit l'étape. */
  const renderMarker = (entry: CatalogEntry) => {
    const draft = drafts[entry.code];
    const flag = flagFor(entry, draft);
    return (
      <div key={entry.code} className="space-y-2 rounded-lg border border-[var(--border)] p-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <span className="text-sm">
            {entry.label}
            {entry.unit ? (
              <span className="font-data ml-2 text-xs text-[var(--text-faint)]">
                {entry.unit}
              </span>
            ) : null}
          </span>
          {flag ? (
            <span className={`font-data text-xs ${FLAG_STYLE[flag]}`} title={FLAG_LABELS[flag]}>
              {flag === "N" ? "normal" : flag}
            </span>
          ) : entry.refLow != null || entry.refHigh != null ? (
            <span className="font-data text-[11px] text-[var(--text-faint)]">
              {entry.refLow == null ? "≤" : fr(entry.refLow, 1)}
              {entry.refLow != null && entry.refHigh != null ? "–" : " "}
              {entry.refHigh == null ? "" : fr(entry.refHigh, 1)}
            </span>
          ) : null}
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <NumberField
            label="Valeur"
            value={draft?.value ?? ""}
            onChange={(e) => update(entry.code, { value: e.target.value })}
          />
          <NumberField
            label="Réf. min"
            value={draft?.refLow ?? ""}
            onChange={(e) => update(entry.code, { refLow: e.target.value })}
          />
          <NumberField
            label="Réf. max"
            value={draft?.refHigh ?? ""}
            onChange={(e) => update(entry.code, { refHigh: e.target.value })}
          />
          <TextField
            label="Drapeau labo"
            placeholder="H, L…"
            value={draft?.labFlag ?? ""}
            onChange={(e) => update(entry.code, { labFlag: e.target.value })}
          />
        </div>
      </div>
    );
  };

  /**
   * Une étape par catégorie de marqueurs.
   *
   * Un rapport de laboratoire ne contient jamais tout le catalogue : chaque
   * étape se saute, et le compteur en tête dit combien de marqueurs sont déjà
   * remplis — sans quoi on ne sait jamais où l'on en est dans quarante-quatre.
   */
  const steps: WizardStep[] = [
    {
      id: "entete",
      label: kind === "cpet" ? "L'épreuve" : "Le prélèvement",
      hint: "D'où vient le rapport, et de quand.",
      content: (
        <>
          <div className="grid grid-cols-2 gap-4">
            <TextField
              label={kind === "cpet" ? "Date du test" : "Date du prélèvement"}
              type="date"
              value={drawnOn}
              onChange={(e) => setDrawnOn(e.target.value)}
            />
            <TextField
              label="Laboratoire"
              placeholder={kind === "cpet" ? "Université de Sherbrooke" : "Hôpital Sainte-Croix"}
              value={lab}
              onChange={(e) => setLab(e.target.value)}
            />
          </div>
          <TextField
            label="Prescrit par"
            value={orderedBy}
            onChange={(e) => setOrderedBy(e.target.value)}
          />
          {kind === "cpet" ? (
            <TextField
              label="Protocole"
              placeholder="Rampe 25 W/min sur ergocycle"
              value={protocol}
              onChange={(e) => setProtocol(e.target.value)}
            />
          ) : (
            <Toggle label="Prélèvement à jeun" checked={fasting} onChange={setFasting} />
          )}
          <TextField
            label="Notes"
            placeholder="Contexte du prélèvement — séance la veille, jeûne prolongé…"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </>
      ),
      validate: () => (drawnOn ? null : "Il faut une date."),
    },
    ...byCategory.map(([category, entries]) => ({
      id: category,
      label: category,
      hint: `${entries.length} marqueur${entries.length > 1 ? "s" : ""} · laisse vide ce qui n'est pas sur ton rapport.`,
      content: <>{entries.map(renderMarker)}</>,
    })),
    {
      id: "rapport",
      label: "Le rapport",
      hint: "Le PDF original, archivé tel quel.",
      content: (
        <>
          <div className="space-y-2 rounded-lg border border-[var(--border)] p-4">
        <p className="text-sm text-[var(--text-mute)]">Rapport PDF (optionnel)</p>
        <input
          ref={fileInput}
          type="file"
          accept="application/pdf,.pdf"
          className="block w-full text-xs text-[var(--text-mute)] file:mr-3 file:rounded-lg file:border file:border-[var(--border)] file:bg-[var(--surface-hi)] file:px-3 file:py-2 file:text-xs file:text-[var(--text)]"
        />
        <p className="text-xs text-[var(--text-faint)]">
          Archivé dans un bucket privé, servi par URL signée. 25 Mo max.
        </p>
      </div>
        </>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <TextField
          label="Chercher un marqueur"
          placeholder="ferritine, lipides, TSH…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>
      <p className="font-data text-xs text-[var(--text-mute)]">
        {filled.length} marqueur{filled.length > 1 ? "s" : ""} rempli
        {filled.length > 1 ? "s" : ""}
      </p>

      <Wizard
        steps={steps}
        onSubmit={submit}
        submitLabel={`Enregistrer ${filled.length} marqueur${filled.length > 1 ? "s" : ""}`}
        pending={pending}
        submitDisabled={filled.length === 0}
        footer={
          result ? (
            <div
              className={`rounded-lg border px-4 py-3 text-sm ${
                result.ok
                  ? "border-[var(--primary-dim)]/50 bg-[var(--primary-dim)]/10 text-[var(--primary)]"
                  : "border-[var(--red)]/40 bg-[var(--red)]/10 text-[var(--red)]"
              }`}
            >
              {result.message}
            </div>
          ) : null
        }
      />

      <p className="text-xs leading-relaxed text-[var(--text-faint)]">
        Saisis la plage imprimée sur ton rapport quand elle diffère de celle proposée :
        deux laboratoires ne mesurent pas pareil, et c&apos;est le rapport qui fait foi.
        Les marqueurs laissés vides ne sont pas enregistrés.
      </p>
    </div>
  );
}
