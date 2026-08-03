"use client";

import {
  CartesianGrid,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ComposedChart,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { ALERT_THRESHOLDS } from "@/lib/rules/alerts";

/**
 * §6.3 — historique du pic de force, avec la bande de moyenne glissante 21 j
 * et le seuil de décharge à 85 % (règle `STRENGTH_DROP`, §4.2).
 */
export function PeakHistory({
  points,
}: {
  points: { day: string; peakN: number; isValid: boolean; mean21dN: number | null }[];
}) {
  if (points.length === 0) {
    return (
      <p className="text-sm text-[var(--text-faint)]">Aucun test IMTP enregistré.</p>
    );
  }

  const data = points.map((p) => ({
    ...p,
    // Les essais invalides sont tracés à part : ils ne font pas la tendance.
    validPeak: p.isValid ? p.peakN : null,
    invalidPeak: p.isValid ? null : p.peakN,
    dechargeN:
      p.mean21dN == null
        ? null
        : p.mean21dN * ALERT_THRESHOLDS.STRENGTH_DROP_MIN_RATIO,
  }));

  const single = points.length === 1;

  return (
    <div className="space-y-3">
      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -8 }}>
            <CartesianGrid stroke="var(--border)" strokeDasharray="2 4" vertical={false} />
            <XAxis
              dataKey="day"
              tick={{ fill: "var(--text-faint)", fontSize: 11 }}
              stroke="var(--border)"
              tickFormatter={(d: string) => d.slice(5)}
            />
            <YAxis
              tick={{ fill: "var(--text-faint)", fontSize: 11 }}
              stroke="var(--border)"
              unit=" N"
              width={62}
            />
            <Tooltip
              contentStyle={{
                background: "var(--surface)",
                border: "1px solid var(--border-hi)",
                borderRadius: 10,
                fontSize: 12,
              }}
              labelStyle={{ color: "var(--text-mute)" }}
            />
            <Line
              dataKey="mean21dN"
              name="Moyenne 21 j"
              stroke="var(--primary-dim)"
              strokeWidth={1.5}
              dot={false}
              connectNulls
              isAnimationActive={false}
            />
            <Line
              dataKey="dechargeN"
              name="Seuil de décharge (85 %)"
              stroke="var(--amber)"
              strokeWidth={1}
              strokeDasharray="4 4"
              dot={false}
              connectNulls
              isAnimationActive={false}
            />
            <Line
              dataKey="validPeak"
              name="Pic valide"
              stroke="var(--primary)"
              strokeWidth={2}
              dot={{ r: 3 }}
              connectNulls
              isAnimationActive={false}
            />
            <Scatter dataKey="invalidPeak" name="Pic invalide" fill="var(--red)" />
            {single ? (
              <ReferenceLine
                y={data[0].peakN}
                stroke="var(--border-hi)"
                strokeDasharray="2 4"
              />
            ) : null}
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      <p className="text-xs text-[var(--text-faint)]">
        Les essais invalides sont en points rouges : ils sont affichés mais n&apos;entrent
        ni dans la moyenne 21 jours ni dans le seuil de décharge.
      </p>
    </div>
  );
}
