"use client";

import { useMemo } from "react";
import type { ScoreTrendPoint } from "@/types";

interface ScoreTrendChartProps {
  data: ScoreTrendPoint[];
}

const W = 620;
const H = 220;
const PAD = { top: 20, right: 20, bottom: 32, left: 36 };

export function ScoreTrendChart({ data }: ScoreTrendChartProps) {
  const chart = useMemo(() => {
    const innerW = W - PAD.left - PAD.right;
    const innerH = H - PAD.top - PAD.bottom;

    const x = (i: number): number =>
      data.length <= 1
        ? PAD.left + innerW / 2
        : PAD.left + (i / (data.length - 1)) * innerW;
    const y = (score: number): number =>
      PAD.top + innerH - (score / 100) * innerH;

    const points = data.map((d, i) => ({ px: x(i), py: y(d.score), ...d }));
    const linePath = points
      .map((p, i) => `${i === 0 ? "M" : "L"} ${p.px} ${p.py}`)
      .join(" ");
    const areaPath =
      points.length > 0
        ? `${linePath} L ${points[points.length - 1].px} ${PAD.top + innerH} L ${points[0].px} ${PAD.top + innerH} Z`
        : "";

    return { points, linePath, areaPath, innerH };
  }, [data]);

  if (data.length === 0) {
    return (
      <div className="glass rounded-2xl p-8 text-center">
        <p className="text-sm text-muted-foreground">
          No completed sessions yet. Finish a study session to see your score trend.
        </p>
      </div>
    );
  }

  return (
    <div className="glass rounded-2xl p-5">
      <h3 className="text-sm font-semibold text-foreground mb-4">Score Over Time</h3>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Score trend">
        <defs>
          <linearGradient id="scoreArea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.25" />
            <stop offset="100%" stopColor="#3b82f6" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Gridlines */}
        {[0, 25, 50, 75, 100].map((tick) => {
          const ty = PAD.top + chart.innerH - (tick / 100) * chart.innerH;
          return (
            <g key={tick}>
              <line
                x1={PAD.left}
                y1={ty}
                x2={W - PAD.right}
                y2={ty}
                stroke="rgba(255,255,255,0.06)"
                strokeWidth="1"
              />
              <text
                x={PAD.left - 8}
                y={ty + 3}
                textAnchor="end"
                fontSize="9"
                fill="rgba(255,255,255,0.4)"
              >
                {tick}
              </text>
            </g>
          );
        })}

        {chart.areaPath && <path d={chart.areaPath} fill="url(#scoreArea)" />}
        {chart.linePath && (
          <path
            d={chart.linePath}
            fill="none"
            stroke="#3b82f6"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {chart.points.map((p) => (
          <circle
            key={p.sessionId}
            cx={p.px}
            cy={p.py}
            r="3.5"
            fill="#0a0a0a"
            stroke="#3b82f6"
            strokeWidth="2"
          />
        ))}
      </svg>
      <p className="text-xs text-muted-foreground text-center mt-1">
        {data.length} completed session{data.length !== 1 ? "s" : ""}
      </p>
    </div>
  );
}
