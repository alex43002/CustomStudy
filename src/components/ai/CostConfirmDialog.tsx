"use client";

import { DollarSign } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { formatUsd, type CostEstimate } from "@/lib/pricing";

interface CostConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Dialog heading — e.g. "Generate study set". */
  title: string;
  /** One-sentence description of what the AI call will do. */
  description: string;
  estimate: CostEstimate;
  /** Action label on the confirm button — e.g. "Generate", "Grade Test". */
  confirmLabel: string;
  onConfirm: () => void;
}

/**
 * A reusable cost-preview confirmation. Shows the best-guess price plus the
 * low/high range and explains that it's billed against the user's Anthropic key.
 * Used before every AI call so the user can opt out before spending.
 */
export function CostConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  estimate,
  confirmLabel,
  onConfirm,
}: CostConfirmDialogProps) {
  const handleConfirm = () => {
    onConfirm();
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-background border-white/10">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        <div className="rounded-xl border border-primary/20 bg-primary/[0.04] px-5 py-4">
          <div className="flex items-baseline gap-2">
            <DollarSign className="h-4 w-4 text-primary self-center" />
            <span className="text-2xl font-semibold text-foreground tabular-nums">
              ≈ {formatUsd(estimate.cost)}
            </span>
            <span className="text-xs text-muted-foreground ml-2">
              estimated
            </span>
          </div>
          <p className="text-xs text-muted-foreground mt-1.5">
            Range {formatUsd(estimate.low)} – {formatUsd(estimate.high)} depending
            on prompt cache; you&apos;ll see the actual amount after the call.
          </p>
        </div>

        <p className="text-[11px] text-muted-foreground">
          Billed against your Anthropic key at Claude Sonnet 4.6 pricing.
          About {estimate.inputTokens.toLocaleString()} input /{" "}
          {estimate.outputTokens.toLocaleString()} output tokens.
        </p>

        <DialogFooter>
          <Button
            variant="ghost"
            onClick={() => onOpenChange(false)}
            className="rounded-lg"
          >
            Cancel
          </Button>
          <Button onClick={handleConfirm} className="rounded-lg">
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
