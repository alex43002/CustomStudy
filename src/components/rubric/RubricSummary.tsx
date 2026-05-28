"use client";

import { useState } from "react";
import { Info } from "lucide-react";
import { RubricDialog } from "./RubricDialog";
import { cn } from "@/lib/utils";
import type { Rubric } from "@/lib/rubrics";

interface RubricSummaryProps {
  rubric: Rubric;
  className?: string;
}

/**
 * An always-visible one-line scoring summary with a "Full rubric" button
 * that opens the complete breakdown in a dialog.
 */
export function RubricSummary({ rubric, className }: RubricSummaryProps) {
  const [open, setOpen] = useState(false);

  return (
    <div
      className={cn(
        "flex items-start gap-2 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2",
        className
      )}
    >
      <Info className="h-3.5 w-3.5 text-muted-foreground flex-shrink-0 mt-0.5" />
      <p className="text-xs text-muted-foreground flex-1 leading-relaxed">
        {rubric.summary}
      </p>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="text-xs font-medium text-primary hover:underline flex-shrink-0"
      >
        Full rubric
      </button>
      <RubricDialog rubric={rubric} open={open} onOpenChange={setOpen} />
    </div>
  );
}

/** A compact icon-only rubric trigger — for headers and tight spaces. */
export function RubricButton({
  rubric,
  label = "Rubric",
}: {
  rubric: Rubric;
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
      >
        <Info className="h-3.5 w-3.5" />
        {label}
      </button>
      <RubricDialog rubric={rubric} open={open} onOpenChange={setOpen} />
    </>
  );
}
