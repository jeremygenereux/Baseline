"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { VOLTRA_COMMANDS } from "@/lib/voltra/allowlist";
import {
  isometricAttemptsSince,
  unwrapWorkoutList,
  type IsometricAttempt,
} from "@/lib/voltra/isometric";

/**
 * Le pont Voltra dans le test isométrique guidé (§8).
 *
 * « Démarre le Voltra placé dans cette position et hit next » : ce panneau
 * pilote la machine depuis le protocole — mode isométrique, charge, relâche —
 * puis rapatrie le pic de l'essai en newtons, sans ressaisie.
 *
 * Trois règles, non négociables :
 *
 * - **Les blocages du CLI sont des murs, pas des suggestions.** Câble hors
 *   zéro, appareil hors socle, risque physique non accepté : on affiche le
 *   motif exact et on s'arrête. Jamais de `--force` — la liste blanche le
 *   refuse de toute façon.
 * - **L'acceptation du risque physique appartient à l'humain.** Si le CLI la
 *   demande, on montre la commande à taper soi-même dans un terminal. L'app
 *   ne consent jamais à ta place à une machine qui tire.
 * - **Le lime n'apparaît que sur ce qui vient de l'appareil** (§7.2) — ce
 *   panneau y a droit, le reste du formulaire non.
 */

interface VoltraStatus {
  connected?: boolean;
  trainingMode?: string;
  mode?: string;
  loaded?: boolean;
  message?: string;
  error?: string;
  battery?: number | { level?: number; percent?: number };
  [key: string]: unknown;
}

type BridgeState = "verification" | "eteint" | "pret";

/** L'instant local au format du CLI (`2026-08-06T10:12:00`), pour le filtre. */
function nowIso(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

export function VoltraBridge({
  onAttempt,
}: {
  /** Reçoit l'essai rapatrié — c'est lui qui remplit le formulaire. */
  onAttempt: (attempt: IsometricAttempt) => void;
}) {
  const [bridge, setBridge] = useState<BridgeState>("verification");
  const [status, setStatus] = useState<VoltraStatus | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [lastPulled, setLastPulled] = useState<IsometricAttempt | null>(null);
  // Les essais d'avant l'ouverture du panneau ne sont pas l'essai en cours.
  const openedAt = useRef(nowIso());

  const call = useCallback(async (args: readonly string[], label: string) => {
    setBusy(label);
    setNotice(null);
    try {
      const res = await fetch("/api/voltra/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ args }),
      });
      const json = (await res.json()) as { ok: boolean; data?: unknown; error?: string };
      if (!json.ok) {
        // 403 = pont désactivé ou requête non locale : saisie manuelle, sans drame.
        if (res.status === 403) setBridge("eteint");
        else setNotice(json.error ?? "Échec de la commande.");
        return null;
      }
      setBridge("pret");
      return json.data;
    } catch {
      setBridge("eteint");
      return null;
    } finally {
      setBusy(null);
    }
  }, []);

  const refresh = useCallback(async () => {
    const data = (await call(VOLTRA_COMMANDS.status, "status")) as VoltraStatus | null;
    if (data) setStatus(data);
  }, [call]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const commande = useCallback(
    async (args: readonly string[], label: string) => {
      const data = (await call(args, label)) as VoltraStatus | null;
      // Le CLI répond souvent avec son message d'état ou de blocage : on le
      // relaie mot pour mot plutôt que de le traduire en optimisme.
      if (data?.message || data?.error) setNotice(String(data.message ?? data.error));
      await refresh();
    },
    [call, refresh],
  );

  const rapatrier = useCallback(async () => {
    const data = await call(VOLTRA_COMMANDS.workoutList, "rapatrier");
    if (data == null) return;
    const attempts = isometricAttemptsSince(unwrapWorkoutList(data), openedAt.current);
    if (attempts.length === 0) {
      setNotice(
        "Aucun essai isométrique depuis l'ouverture du panneau. Fais l'essai, puis rapatrie.",
      );
      return;
    }
    const dernier = attempts[attempts.length - 1];
    setLastPulled(dernier);
    onAttempt(dernier);
  }, [call, onAttempt]);

  if (bridge === "eteint") {
    return (
      <p className="rounded-lg border border-[var(--border)] px-4 py-3 text-xs leading-relaxed text-[var(--text-faint)]">
        Pont Voltra inactif (local uniquement, <span className="font-data">VOLTRA_BRIDGE_ENABLED=1</span>).
        La saisie manuelle marche exactement pareil.
      </p>
    );
  }

  const connected = Boolean(status?.connected);
  const mode = String(status?.trainingMode ?? status?.mode ?? "—");
  const risqueNonAccepte = /physical risk/i.test(notice ?? "");

  return (
    <div className="card card--voltra space-y-3 p-4">
      <div className="flex items-baseline justify-between gap-3">
        <p className="font-data text-xs tracking-[0.2em] text-[var(--voltra)]">
          PONT VOLTRA
        </p>
        <span
          className={`font-data text-[11px] ${connected ? "text-[var(--voltra)]" : "text-[var(--text-faint)]"}`}
        >
          {bridge === "verification"
            ? "vérification…"
            : connected
              ? `connecté · mode ${mode}${status?.loaded ? " · en charge" : ""}`
              : "déconnecté"}
        </span>
      </div>

      <div className="flex flex-wrap gap-2">
        {!connected ? (
          <BridgeButton
            onClick={() => void commande(VOLTRA_COMMANDS.reconnect, "reconnect")}
            busy={busy}
            label="reconnect"
            accent
          >
            Reconnecter
          </BridgeButton>
        ) : (
          <>
            <BridgeButton
              onClick={() => void commande(VOLTRA_COMMANDS.setModeIsometric, "mode")}
              busy={busy}
              label="mode"
              accent={mode !== "isometric"}
            >
              Mode isométrique
            </BridgeButton>
            <BridgeButton
              onClick={() => void commande(VOLTRA_COMMANDS.load, "load")}
              busy={busy}
              label="load"
            >
              Engager la charge
            </BridgeButton>
            <BridgeButton
              onClick={() => void commande(VOLTRA_COMMANDS.unload, "unload")}
              busy={busy}
              label="unload"
            >
              Relâcher
            </BridgeButton>
          </>
        )}
        <BridgeButton onClick={() => void rapatrier()} busy={busy} label="rapatrier" accent>
          Rapatrier le dernier essai
        </BridgeButton>
        <BridgeButton onClick={() => void refresh()} busy={busy} label="status">
          État
        </BridgeButton>
      </div>

      {lastPulled ? (
        <p className="text-xs leading-relaxed">
          <span className="font-data text-[var(--voltra)]">
            {lastPulled.peakForceN} N
          </span>{" "}
          <span className="text-[var(--text-mute)]">
            ({lastPulled.peakForceLbs} lbf
            {lastPulled.durationSec != null ? ` · ${lastPulled.durationSec} s` : ""}) — champs
            remplis, vérifie avant d&apos;enregistrer.
          </span>
        </p>
      ) : null}

      {notice ? (
        <div className="rounded-lg border border-[var(--amber)]/40 bg-[var(--amber)]/5 px-3 py-2">
          <p className="text-xs leading-relaxed text-[var(--amber)]">{notice}</p>
          {risqueNonAccepte ? (
            <p className="mt-1 text-xs leading-relaxed text-[var(--text-mute)]">
              L&apos;acceptation du risque physique se fait toi-même, dans un terminal :{" "}
              <span className="font-data">voltra config accept-physical-risk</span>. L&apos;app
              ne consentira jamais à ta place.
            </p>
          ) : null}
        </div>
      ) : null}

      <p className="text-[11px] leading-relaxed text-[var(--text-faint)]">
        « Engager la charge » met le moteur sous tension — mains sur la barre avant, et
        les blocages de l&apos;appareil (câble hors zéro, hors socle) sont respectés tels
        quels, jamais contournés.
      </p>
    </div>
  );
}

function BridgeButton({
  onClick,
  busy,
  label,
  accent = false,
  children,
}: {
  onClick: () => void;
  busy: string | null;
  label: string;
  accent?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={busy !== null}
      className={`rounded-lg border px-3 py-2 text-xs transition-colors duration-[120ms] disabled:opacity-40 ${
        accent
          ? "border-[var(--voltra)]/40 text-[var(--voltra)] hover:bg-[var(--voltra)]/10"
          : "border-[var(--border)] text-[var(--text-mute)] hover:border-[var(--border-hi)] hover:text-[var(--text)]"
      }`}
    >
      {busy === label ? "…" : children}
    </button>
  );
}
