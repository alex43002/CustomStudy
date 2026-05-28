"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { motion } from "framer-motion";
import { Navbar } from "@/components/layout/Navbar";
import { ReadingGuide } from "@/components/reading/ReadingGuide";
import { CostConfirmDialog } from "@/components/ai/CostConfirmDialog";
import { Button } from "@/components/ui/button";
import { BookOpenText, Sparkles, RefreshCw, AlertTriangle } from "lucide-react";
import { cn, formatRelativeDate } from "@/lib/utils";
import {
  estimateReadingGuideCost,
  formatUsd,
  type AIUsage,
} from "@/lib/pricing";
import { toast } from "sonner";
import type { ReadingGuide as ReadingGuideType } from "@/types";

interface GuideState {
  guide: ReadingGuideType | null;
  stale: boolean;
}

export default function ReadingGuidePage() {
  const { id } = useParams<{ id: string }>();
  const [state, setState] = useState<GuideState>({ guide: null, stale: false });
  const [setName, setSetName] = useState("");
  const [sourceText, setSourceText] = useState("");
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  useEffect(() => {
    async function load() {
      try {
        const [guideRes, setRes] = await Promise.all([
          fetch(`/api/study-sets/${id}/reading-guide`),
          fetch(`/api/study-sets/${id}`),
        ]);
        if (guideRes.ok) setState((await guideRes.json()) as GuideState);
        if (setRes.ok) {
          const set = (await setRes.json()) as {
            name: string;
            sourceText: string;
          };
          setSetName(set.name);
          setSourceText(set.sourceText ?? "");
        }
      } catch {
        toast.error("Failed to load reading guide");
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [id]);

  const estimate = sourceText
    ? estimateReadingGuideCost({ sourceText })
    : null;

  /** Opens the cost-preview dialog before kicking off (or re-running) generation. */
  const handleGenerateClick = () => {
    setConfirmOpen(true);
  };

  const runGeneration = async () => {
    setGenerating(true);
    try {
      const res = await fetch(`/api/study-sets/${id}/reading-guide`, {
        method: "POST",
      });
      const data = (await res.json()) as GuideState & {
        cost?: AIUsage | null;
        error?: string;
      };
      if (!res.ok) throw new Error(data.error ?? "Generation failed");
      setState({ guide: data.guide, stale: data.stale });
      if (data.cost) {
        toast.success(`Study guide ready — ${formatUsd(data.cost.costUsd)}`);
      } else {
        toast.success("Study guide ready");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Generation failed");
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="pt-14">
        <div className="max-w-3xl mx-auto px-6 py-10 space-y-6">
          {/* Header */}
          <div className="flex items-start justify-between gap-4">
            <div>
              <h1 className="text-3xl font-bold tracking-tight text-foreground">
                Study Guide
              </h1>
              <p className="text-muted-foreground text-sm mt-1">
                A plain-language explainer{setName ? ` for ${setName}` : ""}.
              </p>
            </div>
            {state.guide && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleGenerateClick}
                disabled={generating || !estimate}
                className="gap-1.5 rounded-lg border-white/10 flex-shrink-0"
              >
                <RefreshCw
                  className={cn("h-3.5 w-3.5", generating && "animate-spin")}
                />
                {generating ? "Regenerating…" : "Regenerate"}
              </Button>
            )}
          </div>

          {loading && (
            <div className="flex items-center justify-center py-32">
              <div className="w-8 h-8 rounded-full border-2 border-primary border-t-transparent animate-spin" />
            </div>
          )}

          {/* Source-changed banner */}
          {!loading && state.guide && state.stale && (
            <div className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/[0.06] px-4 py-3">
              <AlertTriangle className="h-4 w-4 text-amber-400 flex-shrink-0 mt-0.5" />
              <p className="text-xs leading-relaxed text-amber-200/90">
                The source material changed since this guide was generated.
                Regenerate to refresh it.
              </p>
            </div>
          )}

          {/* Generating (no existing guide) */}
          {!loading && !state.guide && generating && (
            <div className="glass rounded-2xl p-10 flex flex-col items-center text-center gap-3">
              <div className="w-8 h-8 rounded-full border-2 border-primary border-t-transparent animate-spin" />
              <p className="text-sm text-foreground">
                Writing your study guide…
              </p>
              <p className="text-xs text-muted-foreground">
                This can take up to a minute.
              </p>
            </div>
          )}

          {/* Empty state */}
          {!loading && !state.guide && !generating && (
            <div className="glass rounded-2xl p-10 flex flex-col items-center text-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-primary/15 border border-primary/30 flex items-center justify-center">
                <BookOpenText className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="font-semibold text-foreground">
                  No study guide yet
                </p>
                <p className="text-sm text-muted-foreground mt-1 max-w-sm">
                  Turn this set&apos;s source material into a clear, readable
                  explainer — an overview, sectioned explanations, key terms,
                  and worked examples.
                </p>
              </div>
              <Button
                onClick={handleGenerateClick}
                disabled={generating || !estimate}
                className="gap-1.5 rounded-lg"
              >
                <Sparkles className="h-4 w-4" />
                Generate Study Guide
              </Button>
              <p className="text-[11px] text-muted-foreground">
                Uses one AI request — you&apos;ll see the cost before confirming.
              </p>
            </div>
          )}

          {/* The guide */}
          {!loading && state.guide && (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
              className="space-y-5"
            >
              <p className="text-xs text-muted-foreground">
                Generated {formatRelativeDate(state.guide.generatedAt)}
              </p>
              <ReadingGuide guide={state.guide} />
            </motion.div>
          )}
        </div>
      </main>

      {estimate && (
        <CostConfirmDialog
          open={confirmOpen}
          onOpenChange={setConfirmOpen}
          title={state.guide ? "Regenerate Study Guide" : "Generate Study Guide"}
          description={`Claude will turn the source material${setName ? ` for ${setName}` : ""} into a readable, sectioned study guide.`}
          estimate={estimate}
          confirmLabel={state.guide ? "Regenerate" : "Generate"}
          onConfirm={runGeneration}
        />
      )}
    </div>
  );
}
