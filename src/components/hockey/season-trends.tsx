"use client";

import { useState } from "react";
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import type { GameSummary } from "@/lib/hockey-types";

/** §6.4 Saison — courbes d'évolution par métrique. */

const METRICS = [
  { key: "toiMin", label: "Temps de glace", unit: "min" },
  { key: "distanceTotalM", label: "Distance", unit: "m" },
  { key: "vmaxAvg", label: "Vmax moyenne", unit: "km/h" },
  { key: "explosivityAvg", label: "Explosivité", unit: "" },
  { key: "hrMaxAvg", label: "FC max moyenne", unit: "bpm" },
  { key: "shiftCount", label: "Nombre de shifts", unit: "" },
] as const;

type MetricKey = (typeof METRICS)[number]["key"];

export function SeasonTrends({ games }: { games: GameSummary[] }) {
  const [metric, setMetric] = useState<MetricKey>("toiMin");

  if (games.length === 0) {
    return <p className="text-sm text-[var(--text-faint)]">Aucun match importé.</p>;
  }

  const data = games.map((g) => ({
    label: `S${g.weekNo ?? "?"}`,
    opponent: g.opponent ?? "",
    toiMin: g.toiS / 60,
    distanceTotalM: g.distanceTotalM,
    vmaxAvg: g.vmaxAvg,
    explosivityAvg: g.explosivityAvg,
    hrMaxAvg: g.hrMaxAvg,
    shiftCount: g.shiftCount,
  }));

  const current = METRICS.find((m) => m.key === metric)!;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {METRICS.map((m) => (
          <button
            key={m.key}
            type="button"
            aria-pressed={metric === m.key}
            onClick={() => setMetric(m.key)}
            className={`rounded-lg border px-3 py-1.5 text-xs transition-colors duration-[120ms] ${
              metric === m.key
                ? "border-[var(--primary-dim)] bg-[var(--primary-dim)]/15 text-[var(--primary)]"
                : "border-[var(--border)] bg-[var(--surface-hi)] text-[var(--text-mute)] hover:border-[var(--border-hi)] hover:text-[var(--text)]"
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      <div className="h-56 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -12 }}>
            <CartesianGrid stroke="var(--border)" strokeDasharray="2 4" vertical={false} />
            <XAxis
              dataKey="label"
              tick={{ fill: "var(--text-faint)", fontSize: 11 }}
              stroke="var(--border)"
            />
            <YAxis
              tick={{ fill: "var(--text-faint)", fontSize: 11 }}
              stroke="var(--border)"
              width={54}
            />
            <Tooltip
              contentStyle={{
                background: "var(--surface)",
                border: "1px solid var(--border-hi)",
                borderRadius: 10,
                fontSize: 12,
              }}
              labelStyle={{ color: "var(--text-mute)" }}
              formatter={(value) => [
                typeof value === "number"
                  ? `${value.toFixed(1).replace(".", ",")} ${current.unit}`.trim()
                  : "—",
                current.label,
              ]}
              labelFormatter={(label, payload) =>
                `${label} · ${payload?.[0]?.payload?.opponent ?? ""}`
              }
            />
            <Bar
              dataKey={metric}
              fill="var(--primary-dim)"
              radius={[3, 3, 0, 0]}
              isAnimationActive={false}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
