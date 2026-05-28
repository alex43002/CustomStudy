"use client";

import { useEffect, useState } from "react";
import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CostConfirmDialog } from "@/components/ai/CostConfirmDialog";
import {
  estimateExplanationCost,
  formatUsd,
  type AIUsage,
} from "@/lib/pricing";
import { toast } from "sonner";
import type { Question } from "@/types";

interface AnswerExplainBlockProps {
  question: Question;
  studentAnswer: string | null;
}

/**
 * Per-answer "Explain why" panel for the score screen.
 *
 * Behavior:
 *   - On mount, asks the server whether an explanation is already cached
 *     (a free read of `questions.explanation`).
 *   - If cached, renders the explanation immediately, no cost.
 *   - If not cached, shows an "Explain why" button. Clicking it opens the
 *     reusable cost-confirm dialog; on confirm, the POST generates and
 *     persists a fresh explanation. Subsequent expansions hit the cache.
 */
export function AnswerExplainBlock({
  question,
  studentAnswer,
}: AnswerExplainBlockProps) {
  const [explanation, setExplanation] = useState<string | null>(null);
  const [cacheChecked, setCacheChecked] = useState(false);
  const [loading, setLoading] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(
          `/api/questions/${question.studySetId}/${question.id}/explain`
        );
        if (!res.ok) return;
        const data = (await res.json()) as {
          explanation: string | null;
          cached: boolean;
        };
        if (cancelled) return;
        if (data.cached && data.explanation) setExplanation(data.explanation);
      } catch {
        // silent — the Explain button is still reachable
      } finally {
        if (!cancelled) setCacheChecked(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [question.id]);

  const estimate = estimateExplanationCost({
    question: question.front,
    modelAnswer: question.back,
    type: question.type,
    options: question.type === "mcq" ? question.options : null,
    studentAnswer,
  });

  const runExplain = async () => {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/questions/${question.studySetId}/${question.id}/explain`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ studentAnswer }),
        }
      );
      const data = (await res.json()) as {
        explanation?: string;
        cost?: AIUsage | null;
        error?: string;
      };
      if (!res.ok || !data.explanation) {
        throw new Error(data.error ?? "Explain failed");
      }
      setExplanation(data.explanation);
      if (data.cost) {
        toast.success(`Explanation ready — ${formatUsd(data.cost.costUsd)}`);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Explain failed");
    } finally {
      setLoading(false);
    }
  };

  if (!cacheChecked) return null;

  if (explanation) {
    return (
      <div className="pt-1 border-t border-white/[0.06]">
        <div className="flex items-center gap-1.5 mb-1">
          <Sparkles className="h-3 w-3 text-primary" />
          <p className="text-xs font-semibold text-primary">AI explanation</p>
        </div>
        <p className="text-xs text-foreground/85 leading-relaxed whitespace-pre-wrap">
          {explanation}
        </p>
      </div>
    );
  }

  return (
    <div className="pt-1 border-t border-white/[0.06]">
      <Button
        variant="outline"
        size="sm"
        onClick={() => setConfirmOpen(true)}
        disabled={loading}
        className="gap-1.5 rounded-lg border-white/10 text-xs h-7"
      >
        <Sparkles className="h-3 w-3" />
        {loading ? "Explaining…" : "Explain why"}
      </Button>
      <CostConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Explain this answer"
        description="Claude will write a short tutor-style explanation of why the correct answer is correct."
        estimate={estimate}
        confirmLabel="Explain"
        onConfirm={runExplain}
      />
    </div>
  );
}
