"use client";

import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import type { TrendPoint } from "@/lib/data/body";

/**
 * §6.2 — courbes poids / masse maigre / masse grasse, toutes en moyenne 7 j
 * (§3.2). Recharts, comme prévu au §1.2 pour les séries temporelles.
 */
const SERIES = [
  { key: "weightKg", label: "Poids", color: "var(--primary)" },
  { key: "leanMassKg", label: "Masse maigre", color: "var(--primary-dim)" },
  { key: "fatMassKg", label: "Masse grasse", color: "var(--amber)" },
] as const;

export function TrendChart({ trend }: { trend: TrendPoint[] }) {
  if (trend.length < 2) {
    return (
      <p className="text-sm text-[var(--text-faint)]">
        Il faut au moins deux scans pour tracer une tendance. {trend.length} enregistré
        {trend.length > 1 ? "s" : ""} pour l&apos;instant.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-4">
        {SERIES.map((s) => (
          <span key={s.key} className="flex items-center gap-2 text-xs text-[var(--text-mute)]">
            <span
              aria-hidden
              className="inline-block h-0.5 w-4"
              style={{ background: s.color }}
            />
            {s.label}
          </span>
        ))}
      </div>

      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={trend} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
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
              domain={["dataMin - 2", "dataMax + 2"]}
              unit=" kg"
              width={64}
            />
            <Tooltip
              contentStyle={{
                background: "var(--surface)",
                border: "1px solid var(--border-hi)",
                borderRadius: 10,
                fontSize: 12,
              }}
              labelStyle={{ color: "var(--text-mute)" }}
              formatter={(value, name) => [
                typeof value === "number"
                  ? `${value.toFixed(1).replace(".", ",")} kg`
                  : "—",
                SERIES.find((s) => s.key === name)?.label ?? String(name),
              ]}
            />
            {SERIES.map((s) => (
              <Line
                key={s.key}
                type="monotone"
                dataKey={s.key}
                stroke={s.color}
                strokeWidth={1.75}
                dot={false}
                activeDot={{ r: 3 }}
                connectNulls
                isAnimationActive={false}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>

      <p className="text-xs text-[var(--text-faint)]">
        Moyennes glissantes 7 jours. La bio-impédance varie au jour le jour avec
        l&apos;hydratation et le glycogène : la valeur brute d&apos;un jour ne se lit pas
        comme une tendance.
      </p>
    </div>
  );
}
