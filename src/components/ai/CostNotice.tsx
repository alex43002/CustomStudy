"use client";

import { CircleDollarSign } from "lucide-react";
import { formatUsd, type CostEstimate } from "@/lib/pricing";
import { cn } from "@/lib/utils";

interface CostNoticeProps {
  /** What the cost is for, e.g. "AI grading at the end of this test". */
  label: string;
  estimate: CostEstimate;
  className?: string;
}

/**
 * Non-blocking heads-up: a small bordered panel with the approximate cost.
 * Used when we want the user informed but not gated by a dialog (e.g. at the
 * start of a free-response test, before they've earned the right to confirm).
 */
export function CostNotice({ label, estimate, className }: CostNoticeProps) {
  return (
    <div
      className={cn(
        "flex items-start gap-2 rounded-xl border border-amber-500/20 bg-amber-500/[0.04] px-3 py-2",
        className
      )}
    >
      <CircleDollarSign className="h-3.5 w-3.5 text-amber-400 flex-shrink-0 mt-0.5" />
      <p className="text-xs text-amber-200/90 leading-relaxed flex-1">
        {label} will cost about{" "}
        <span className="font-semibold tabular-nums">
          {formatUsd(estimate.cost)}
        </span>{" "}
        <span className="text-muted-foreground">
          ({formatUsd(estimate.low)} – {formatUsd(estimate.high)})
        </span>
        .
      </p>
    </div>
  );
}
