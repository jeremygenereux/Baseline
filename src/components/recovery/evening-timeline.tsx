import { MODALITY_LABELS, type RecoveryModality } from "@/lib/rules/recovery";
import type { RecoveryDay } from "@/lib/data/recovery";

/**
 * Timeline d'une soirée de récupération.
 *
 * L'ordre du protocole se lit d'un coup d'œil : lumière rouge, puis spa, le
 * sauna décalé de la séance de résistance. Une inversion se voit sans avoir à
 * comparer deux heures dans un tableau.
 */

const W = 900;
const H = 110;
const PAD = { left: 56, right: 16, top: 24, bottom: 28 };

const COLORS: Record<RecoveryModality, string> = {
  hypervolt: "rgba(111,126,134,0.75)",
  pbm: "rgba(255,77,77,0.6)",
  sauna: "rgba(255,176,32,0.7)",
  spa: "rgba(0,232,123,0.7)",
  mobility: "rgba(111,126,134,0.5)",
};

interface Block {
  modality: RecoveryModality;
  startMs: number;
  minutes: number;
}

function clockOf(iso: string): string {
  return new Date(iso).toLocaleTimeString("en-CA", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

export function EveningTimeline({
  day,
  bedtime,
}: {
  day: RecoveryDay;
  bedtime: string | null;
}) {
  const blocks: Block[] = [];
  const push = (modality: RecoveryModality, at: string | null, minutes: number | null) => {
    if (!at || minutes == null) return;
    blocks.push({ modality, startMs: Date.parse(at), minutes });
  };

  push("hypervolt", day.hypervoltAt, day.hypervoltMin);
  push("pbm", day.pbmAt, day.pbmMin);
  push("sauna", day.saunaAt, day.saunaMin);
  push("spa", day.spaAt, day.spaMin);

  if (blocks.length === 0) {
    return (
      <p className="text-xs text-[var(--text-faint)]">
        Aucune heure enregistrée — la timeline a besoin des heures de séance.
      </p>
    );
  }

  const starts = blocks.map((b) => b.startMs);
  const ends = blocks.map((b) => b.startMs + b.minutes * 60_000);

  // Le coucher borne la fenêtre à droite quand il est connu.
  let bedMs: number | null = null;
  if (bedtime) {
    const anchor = new Date(Math.max(...ends));
    const [h, m] = bedtime.split(":").map(Number);
    const bed = new Date(anchor);
    bed.setHours(h, m, 0, 0);
    if (bed.getTime() < anchor.getTime()) bed.setDate(bed.getDate() + 1);
    bedMs = bed.getTime();
  }

  const from = Math.min(...starts) - 15 * 60_000;
  const to = Math.max(...ends, bedMs ?? 0) + 15 * 60_000;
  const span = Math.max(1, to - from);

  const x = (ms: number) => PAD.left + ((ms - from) / span) * (W - PAD.left - PAD.right);
  const rowY = (i: number) => PAD.top + i * 20;

  return (
    <div className="space-y-2">
      <div className="overflow-x-auto">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="h-[110px] w-full min-w-[560px]"
          role="img"
          aria-label="Déroulé de la soirée de récupération"
        >
          {blocks.map((b, i) => {
            const bx = x(b.startMs);
            const bw = Math.max(4, x(b.startMs + b.minutes * 60_000) - bx);
            return (
              <g key={`${b.modality}-${b.startMs}`}>
                <text
                  x={PAD.left - 8}
                  y={rowY(i) + 11}
                  textAnchor="end"
                  fontSize="10"
                  fill="var(--text-mute)"
                >
                  {MODALITY_LABELS[b.modality]}
                </text>
                <rect
                  x={bx}
                  y={rowY(i)}
                  width={bw}
                  height={14}
                  rx="3"
                  fill={COLORS[b.modality]}
                />
                <text
                  x={bx + bw + 6}
                  y={rowY(i) + 11}
                  fontSize="10"
                  fill="var(--text-faint)"
                  className="font-data"
                >
                  {clockOf(new Date(b.startMs).toISOString())} · {b.minutes} min
                </text>
              </g>
            );
          })}

          {bedMs != null ? (
            <g>
              <line
                x1={x(bedMs)}
                x2={x(bedMs)}
                y1={PAD.top - 8}
                y2={H - PAD.bottom}
                stroke="var(--border-hi)"
                strokeDasharray="3 3"
              />
              <text
                x={x(bedMs) - 4}
                y={H - PAD.bottom + 12}
                textAnchor="end"
                fontSize="10"
                fill="var(--text-faint)"
              >
                coucher {bedtime}
              </text>
            </g>
          ) : null}
        </svg>
      </div>
    </div>
  );
}
