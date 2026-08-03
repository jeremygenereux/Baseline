"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";

import { ENTRY_FORMS } from "@/lib/schemas/entry";

/** §7.6 — `⌘K` ouvre la saisie rapide depuis n'importe quel écran. */
export function CommandPalette() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [cursor, setCursor] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key.toLowerCase() === "k" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        setOpen((v) => !v);
        setQuery("");
        setCursor(0);
      }
      if (event.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return ENTRY_FORMS.slice();
    return ENTRY_FORMS.filter(
      (f) => f.label.toLowerCase().includes(q) || f.hint.toLowerCase().includes(q),
    );
  }, [query]);

  if (!open) return null;

  function go(key: string) {
    setOpen(false);
    router.push(`/saisir?f=${key}`);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/70 px-4 pt-[12vh]"
      onClick={() => setOpen(false)}
      role="presentation"
    >
      <div
        className="card w-full max-w-lg overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Saisie rapide"
      >
        <input
          ref={inputRef}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setCursor(0);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setCursor((c) => Math.min(c + 1, matches.length - 1));
            }
            if (e.key === "ArrowUp") {
              e.preventDefault();
              setCursor((c) => Math.max(c - 1, 0));
            }
            if (e.key === "Enter" && matches[cursor]) go(matches[cursor].key);
          }}
          placeholder="Saisir une mesure…"
          className="w-full border-b border-[var(--border)] bg-transparent px-5 py-4 text-base outline-none placeholder:text-[var(--text-faint)]"
        />
        <ul className="max-h-80 overflow-y-auto py-2">
          {matches.map((form, i) => (
            <li key={form.key}>
              <button
                type="button"
                onMouseEnter={() => setCursor(i)}
                onClick={() => go(form.key)}
                className={`flex w-full items-center justify-between px-5 py-3 text-left transition-colors duration-[120ms] ${
                  i === cursor ? "bg-[var(--surface-hi)]" : ""
                }`}
              >
                <span>
                  <span className="block text-sm">{form.label}</span>
                  <span className="block text-xs text-[var(--text-faint)]">{form.hint}</span>
                </span>
                {i === cursor ? (
                  <span className="font-data text-xs text-[var(--primary)]">↵</span>
                ) : null}
              </button>
            </li>
          ))}
          {matches.length === 0 ? (
            <li className="px-5 py-3 text-sm text-[var(--text-faint)]">Aucun formulaire.</li>
          ) : null}
        </ul>
      </div>
    </div>
  );
}
