"use client";

import { useCallback, useEffect, useState } from "react";

import { VOLTRA_COMMANDS } from "@/lib/voltra/allowlist";

/**
 * §8 — panneau appareil sur `/force` : batterie, firmware, mode, état de
 * charge, bouton de scan. Bordé en `--voltra`.
 *
 * §7.2 — le lime n'apparaît que sur des données provenant de l'appareil
 * Voltra. La couleur encode la provenance : ce panneau est le seul endroit de
 * l'app qui y a droit.
 */

interface VoltraStatus {
  connected?: boolean;
  connection?: string;
  stale?: boolean;
  message?: string;
  error?: string;
  battery?: number | { level?: number; percent?: number; charging?: boolean };
  firmware?: string;
  mode?: string;
  loaded?: boolean;
  weight?: number;
  device?: { name?: string; id?: string };
  [key: string]: unknown;
}

type Phase = "idle" | "loading" | "done" | "error";

function readBattery(status: VoltraStatus): { pct: number | null; charging: boolean } {
  const b = status.battery;
  if (typeof b === "number") return { pct: b, charging: false };
  if (b && typeof b === "object") {
    return {
      pct: b.level ?? b.percent ?? null,
      charging: Boolean(b.charging),
    };
  }
  return { pct: null, charging: false };
}

export function VoltraPanel() {
  const [status, setStatus] = useState<VoltraStatus | null>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const call = useCallback(async (args: readonly string[], label: string) => {
    setBusy(label);
    setError(null);
    try {
      const res = await fetch("/api/voltra/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ args }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        data?: unknown;
        error?: string;
      };
      if (!json.ok) {
        setError(json.error ?? "Échec de la commande.");
        setPhase("error");
        return null;
      }
      setPhase("done");
      return json.data;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Pont injoignable.");
      setPhase("error");
      return null;
    } finally {
      setBusy(null);
    }
  }, []);

  const refresh = useCallback(async () => {
    setPhase("loading");
    const data = await call(VOLTRA_COMMANDS.status, "status");
    if (data) setStatus(data as VoltraStatus);
  }, [call]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const battery = status ? readBattery(status) : { pct: null, charging: false };
  const connected = Boolean(status?.connected);

  return (
    <div className="card card--voltra p-5">
      <div className="flex items-baseline justify-between gap-3">
        <p className="font-data text-xs tracking-[0.2em] text-[var(--voltra)]">
          APPAREIL VOLTRA
        </p>
        <span
          className={`font-data text-xs ${
            connected ? "text-[var(--voltra)]" : "text-[var(--text-faint)]"
          }`}
        >
          {phase === "loading" ? "lecture…" : connected ? "connecté" : "déconnecté"}
        </span>
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4">
        {[
          {
            label: "BATTERIE",
            value:
              battery.pct == null
                ? "—"
                : `${battery.pct} %${battery.charging ? " ⚡" : ""}`,
          },
          { label: "FIRMWARE", value: status?.firmware ?? "—" },
          { label: "MODE", value: status?.mode ?? "—" },
          {
            label: "CHARGE",
            value:
              status?.loaded == null
                ? "—"
                : status.loaded
                  ? `${status.weight ?? "?"} kg`
                  : "déchargé",
          },
        ].map((f) => (
          <div key={f.label}>
            <dt className="font-data text-[10px] tracking-[0.14em] text-[var(--text-mute)]">
              {f.label}
            </dt>
            <dd className="font-data mt-1 text-sm">{f.value}</dd>
          </div>
        ))}
      </dl>

      {status?.device?.name ? (
        <p className="font-data mt-3 text-xs text-[var(--text-mute)]">
          {status.device.name}
          {status.device.id ? ` · ${status.device.id}` : ""}
        </p>
      ) : null}

      {!connected && (status?.message || status?.error) ? (
        <p className="mt-3 text-xs leading-relaxed text-[var(--text-mute)]">
          {status.message ?? status.error}
        </p>
      ) : null}

      {error ? (
        <p className="mt-3 text-xs text-[var(--red)]">{error}</p>
      ) : null}

      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => void refresh()}
          disabled={busy !== null}
          className="rounded-lg border border-[var(--voltra)]/40 px-3 py-2 text-xs text-[var(--voltra)] transition-colors duration-[120ms] hover:bg-[var(--voltra)]/10 disabled:opacity-40"
        >
          {busy === "status" ? "Lecture…" : "Rafraîchir l'état"}
        </button>
        <button
          type="button"
          onClick={() => void call(VOLTRA_COMMANDS.scan, "scan")}
          disabled={busy !== null}
          className="rounded-lg border border-[var(--border)] px-3 py-2 text-xs text-[var(--text-mute)] transition-colors duration-[120ms] hover:border-[var(--border-hi)] hover:text-[var(--text)] disabled:opacity-40"
        >
          {busy === "scan" ? "Recherche…" : "Chercher un appareil"}
        </button>
      </div>

      <p className="mt-4 text-xs leading-relaxed text-[var(--text-faint)]">
        Le lime est réservé aux données venant de l&apos;appareil. Ce pont s&apos;exécute
        en local uniquement : sept sous-commandes autorisées, aucun shell, aucune
        interpolation de chaîne.
      </p>
    </div>
  );
}
