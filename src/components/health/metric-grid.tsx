"use client";

import { useCallback, useEffect, useState } from "react";

import { Card } from "@/components/ui/card";
import { MetricDrawer } from "@/components/health/metric-drawer";
import { useUnits } from "@/components/units-provider";
import { GOAL_QUANTITY, decimalsFor, fromSi, unitLabel, type Quantity } from "@/lib/unit-fields";
import { formatMinutes } from "@/lib/series";
import type { WatchedMetric } from "@/lib/data/dashboard";

/**
 * Une grille de mesures dont les cartes s'ouvrent.
 *
 * L'URL porte la carte ouverte (`?carte=hrv_sdnn`) — le panneau survit donc à
 * un rechargement et se partage par lien. Mais elle est écrite par l'historique
 * du navigateur, pas par le routeur : `router.replace` relancerait le rendu
 * serveur d'une page qui charge trois jeux de données, pour n'ouvrir qu'un
 * panneau dont toutes les données sont déjà là.
 *
 * Et elle est **lue après le montage**, pas pendant le rendu. `useSearchParams`
 * est une API dynamique : l'appeler ici faisait différer toute la grille par
 * React, et la frontière `Suspense` ne se résolvait jamais — « Voir les 15
 * mesures brutes » ouvrait sur du vide, sur les quatre écrans de système, sans
 * la moindre erreur en console. Le symptôme était muet ; la cause tenait à ce
 * seul appel. `history.replaceState` ne met de toute façon pas ce hook à jour :
 * il ne servait rien et coûtait l'écran.
 */

const ARROW = { hausse: "↑", baisse: "↓", stable: "→" } as const;

/** Grandeur physique d'une clé, quand elle se convertit. */
const QUANTITY_OF: Record<string, Quantity> = {
  weight_kg: "mass",
  diet_energy: "energy",
  active_energy: "energy",
  wrist_temp: "temp",
  ...GOAL_QUANTITY,
};

export function MetricGrid({
  metrics,
  today,
}: {
  metrics: WatchedMetric[];
  today: string;
}) {
  const [openKey, setOpenKey] = useState<string | null>(null);
  const open = metrics.find((m) => m.key === openKey) ?? null;

  // Au montage seulement : le serveur rend la grille sans rien d'ouvert, et le
  // client rouvre ce que l'URL demandait. La grille n'ouvre que ce qu'elle
  // contient — deux grilles sur la même page ne doivent pas afficher le même
  // panneau en double.
  useEffect(() => {
    const wanted = new URLSearchParams(window.location.search).get("carte");
    if (wanted && metrics.some((m) => m.key === wanted)) setOpenKey(wanted);
    // Volontairement au montage : rouvrir à chaque changement de `metrics`
    // ranimerait un panneau que l'utilisateur vient de fermer.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const syncUrl = (key: string | null) => {
    const next = new URLSearchParams(window.location.search);
    if (key) next.set("carte", key);
    else next.delete("carte");
    const query = next.toString();
    window.history.replaceState(
      null,
      "",
      query ? `${window.location.pathname}?${query}` : window.location.pathname,
    );
  };

  const close = useCallback(() => {
    setOpenKey(null);
    syncUrl(null);
  }, []);

  const openCard = useCallback((key: string) => {
    setOpenKey(key);
    syncUrl(key);
  }, []);

  // Échap ferme, et le fond cesse de défiler pendant l'ouverture.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, close]);

  return (
    <>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {metrics.map((m) => (
          <MetricTile key={m.key} metric={m} onOpen={() => openCard(m.key)} />
        ))}
      </div>
      {open ? <MetricDrawer metric={open} today={today} onClose={close} /> : null}
    </>
  );
}

function useDisplay(metric: WatchedMetric) {
  const units = useUnits();
  const q = QUANTITY_OF[metric.key];
  const show = (v: number | null) => (v == null ? null : q ? fromSi(v, q, units) : v);
  const decimals = q ? decimalsFor(q, units) : metric.decimals;
  const unit = q ? unitLabel(q, units) : metric.unit;

  const fr = (v: number | null) =>
    v == null ? "—" : show(v)!.toFixed(decimals).replace(".", ",");

  // Les durées se lisent en heures, pas en minutes brutes.
  const isDuration = metric.unit === "min" && metric.key.startsWith("sleep_");
  const format = (v: number | null) => (isDuration ? formatMinutes(v) : fr(v));

  return { format, unit: isDuration ? "" : unit };
}

function MetricTile({ metric, onOpen }: { metric: WatchedMetric; onOpen: () => void }) {
  const { format, unit } = useDisplay(metric);
  const s = metric.summary;

  return (
    <Card
      interactive
      className="p-4"
      // La carte est un bouton : elle s'ouvre au clavier comme à la souris.
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onOpen();
        }
      }}
    >
      <div className="flex items-baseline justify-between gap-2">
        <p className="truncate text-xs text-[var(--text-mute)]">{metric.label}</p>
        <span
          className={`font-data shrink-0 text-[10px] ${
            s.direction === "stable" ? "text-[var(--text-faint)]" : "text-[var(--text-mute)]"
          }`}
        >
          {ARROW[s.direction]}
          {s.direction !== "stable" && s.deltaPct != null
            ? ` ${Math.abs(s.deltaPct).toFixed(0)} %`
            : ""}
        </span>
      </div>

      <p className="font-data mt-2 text-xl">
        {format(metric.latest?.value ?? null)}
        {unit ? <span className="ml-1 text-xs text-[var(--text-faint)]">{unit}</span> : null}
      </p>

      {/* Trente jours dans la tuile : un an dans cent pixels ne se lit pas.
          Le panneau, lui, propose jusqu'à un an. */}
      <Sparkline points={metric.points.slice(-30).map((p) => p.value)} />

      <p className="font-data mt-2 text-[10px] text-[var(--text-faint)]">
        7 j {format(s.mean7)} · {s.days} j
      </p>
    </Card>
  );
}

function Sparkline({ points }: { points: number[] }) {
  if (points.length < 2) {
    return <div className="mt-3 h-8" aria-hidden />;
  }
  const min = Math.min(...points);
  const max = Math.max(...points);
  const span = max - min || 1;
  const W = 100;
  const H = 24;

  const d = points
    .map((v, i) => {
      const x = (i / (points.length - 1)) * W;
      const y = H - ((v - min) / span) * H;
      return `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="none"
      className="mt-3 h-8 w-full"
      aria-hidden
    >
      <path
        d={d}
        fill="none"
        stroke="var(--primary)"
        strokeWidth="1.2"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

