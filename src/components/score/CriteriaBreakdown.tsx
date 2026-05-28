"use client";

import { motion } from "framer-motion";
import type { CriterionScore } from "@/types";

interface CriteriaBreakdownProps {
  criteria: CriterionScore[];
}

/** Bar color by how much of a criterion's points were earned. */
function barColor(ratio: number): string {
  if (ratio >= 0.85) return "#22c55e";
  if (ratio >= 0.6) return "#3b82f6";
  if (ratio >= 0.35) return "#f59e0b";
  return "#ef4444";
}

/**
 * Shows where a free-response answer's points came from — one labelled,
 * colored bar per rubric criterion. Short red bars mark what to improve.
 */
export function CriteriaBreakdown({ criteria }: CriteriaBreakdownProps) {
  if (criteria.length === 0) return null;

  return (
    <div className="space-y-2">
      {criteria.map((c, i) => {
        const ratio = c.max > 0 ? c.points / c.max : 0;
        return (
          <div key={c.name} className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="text-foreground">{c.name}</span>
              <span className="text-muted-foreground tabular-nums">
                {c.points} / {c.max}
              </span>
            </div>
            <div className="h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
              <motion.div
                className="h-full rounded-full"
                style={{ backgroundColor: barColor(ratio) }}
                initial={{ width: 0 }}
                animate={{ width: `${Math.round(ratio * 100)}%` }}
                transition={{ duration: 0.5, delay: i * 0.05, ease: "easeOut" }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
