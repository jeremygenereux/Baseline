import type { Sparkline } from "@/lib/data/today";

/**
 * §6.1 — le bandeau du bas. SVG natif : Recharts serait disproportionné pour
 * une courbe de sept points sans axe ni interaction.
 *
 * §7.4 — le point le plus récent est l'un des trois seuls endroits qui brillent.
 */
function Spark({ points }: { points: number[] }) {
  if (points.length < 2) {
    return <div className="h-8" aria-hidden />;
  }

  const width = 120;
  const height = 32;
  const min = Math.min(...points);
  const max = Math.max(...points);
  const span = max - min || 1;

  const coords = points.map((value, i) => ({
    x: (i / (points.length - 1)) * width,
    y: height - ((value - min) / span) * (height - 4) - 2,
  }));

  const path = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(" ");
  const last = coords[coords.length - 1];

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="h-8 w-full"
      preserveAspectRatio="none"
      role="img"
      aria-label={`Tendance sur ${points.length} points, de ${min} à ${max}`}
    >
      <polyline
        points={path}
        fill="none"
        stroke="var(--primary-dim)"
        strokeWidth="1.5"
        vectorEffect="non-scaling-stroke"
      />
      <circle cx={last.x} cy={last.y} r="2.5" fill="var(--primary)" />
      <circle cx={last.x} cy={last.y} r="5" fill="var(--glow)" />
    </svg>
  );
}

export function MetricStrip({ metrics }: { metrics: Sparkline[] }) {
  return (
    <div className="card grid grid-cols-2 divide-[var(--border)] sm:grid-cols-3 lg:grid-cols-5 lg:divide-x">
      {metrics.map((metric) => (
        <div key={metric.label} className="space-y-2 p-5">
          <p className="font-data text-[11px] tracking-[0.16em] text-[var(--text-mute)]">
            {metric.label}
          </p>
          <p className="font-data text-xl">
            {metric.value}
            <span className="ml-1 text-xs text-[var(--text-faint)]">{metric.unit}</span>
          </p>
          <Spark points={metric.points} />
          {metric.caption ? (
            <p className="text-[11px] text-[var(--text-faint)]">{metric.caption}</p>
          ) : null}
        </div>
      ))}
    </div>
  );
}
