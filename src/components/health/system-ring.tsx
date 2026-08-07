import Link from "next/link";

import type { SystemRing as Ring } from "@/lib/data/atlas";
import type { Band } from "@/lib/rules/indicators";

/**
 * L'anneau d'un système — l'unité de l'atlas.
 *
 * La fraction est un compte (« 3 sur 4 indicateurs dans leur bande »), jamais
 * un score composite. La couleur vient du **pire** indicateur : un système
 * n'est pas « bon en moyenne » quand une de ses jauges est à corriger.
 * Un anneau sans données le dit, gris, au lieu d'afficher un vert par défaut.
 */

const BAND_COLOR: Record<Band, string> = {
  optimal: "var(--primary)",
  bon: "var(--primary)",
  "à surveiller": "var(--amber)",
  "à corriger": "var(--red)",
};

export function SystemRingCard({ ring }: { ring: Ring }) {
  const color = ring.worst ? BAND_COLOR[ring.worst.band] : "var(--text-faint)";
  const size = 84;
  const stroke = 7;
  const r = (size - stroke) / 2;
  const C = 2 * Math.PI * r;
  const frac = ring.total > 0 ? ring.inBand / ring.total : 0;

  return (
    <Link
      href={ring.href}
      className="card card--interactive flex flex-col items-center gap-3 p-5 text-center"
      style={
        ring.worst?.band === "à corriger"
          ? { boxShadow: "0 10px 30px -16px var(--glow-red)" }
          : undefined
      }
    >
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke="var(--border)"
            strokeWidth={stroke}
          />
          {/* Un arc de longueur nulle avec bout arrondi dessinerait un point
              fantôme : zéro dans la bande = anneau vide, pas un point. */}
          {ring.total > 0 && frac > 0 ? (
            <circle
              cx={size / 2}
              cy={size / 2}
              r={r}
              fill="none"
              stroke={color}
              strokeWidth={stroke}
              strokeLinecap={frac < 1 ? "round" : "butt"}
              strokeDasharray={`${frac * C} ${C - frac * C}`}
            />
          ) : null}
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <p className="font-data text-sm">
            {ring.total > 0 ? (
              <>
                {ring.inBand}
                <span className="text-[var(--text-faint)]">/{ring.total}</span>
              </>
            ) : (
              "—"
            )}
          </p>
        </div>
      </div>

      <div>
        <p className="text-sm">{ring.label}</p>
        <p className="mt-1 text-[11px] leading-relaxed text-[var(--text-faint)]">
          {ring.total === 0
            ? "aucune donnée"
            : ring.worst && ring.worst.band !== "optimal" && ring.worst.band !== "bon"
              ? `${ring.worst.label} ${ring.worst.band}`
              : "dans leurs bandes"}
        </p>
      </div>
    </Link>
  );
}
