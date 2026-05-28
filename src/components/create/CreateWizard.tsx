"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import { TextInputStep } from "./TextInputStep";
import { GeneratingStep } from "./GeneratingStep";
import { PreviewStep } from "./PreviewStep";
import { CostConfirmDialog } from "@/components/ai/CostConfirmDialog";
import {
  estimateGenerationCost,
  formatUsd,
  type AIUsage,
} from "@/lib/pricing";
import type { GenerationResult, GenerationCounts } from "@/types";

type Step = "input" | "generating" | "preview";

const STEP_LABELS = ["Input", "Generating", "Preview"];
const STEP_KEYS: Step[] = ["input", "generating", "preview"];

interface CreateWizardProps {
  mode?: "create" | "expand";
  /** Required when mode is "expand" — the set being expanded. */
  expandSetId?: string;
}

export function CreateWizard({ mode = "create", expandSetId }: CreateWizardProps) {
  const router = useRouter();
  const [step, setStep] = useState<Step>("input");
  const [isSaving, setIsSaving] = useState(false);

  type FormData = {
    name: string;
    description: string;
    sourceText: string;
    counts: GenerationCounts;
  };

  const [formData, setFormData] = useState<FormData | null>(null);
  const [pendingData, setPendingData] = useState<FormData | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const [generationResult, setGenerationResult] =
    useState<GenerationResult | null>(null);

  const stepIndex = STEP_KEYS.indexOf(step);
  const isExpand = mode === "expand";

  /** Opens the cost-preview dialog with the user's input or the current form. */
  const handleGenerate = (data: FormData) => {
    setPendingData(data);
    setConfirmOpen(true);
  };

  /** Runs after the user confirms in the cost dialog — same path for both
   *  first-time generate and regenerate. */
  const proceedToGenerate = () => {
    if (!pendingData) return;
    setFormData(pendingData);
    setGenerationResult(null);
    setStep("generating");
  };

  const handleGenerationComplete = (
    result: GenerationResult,
    cost: AIUsage | null
  ) => {
    setGenerationResult(result);
    if (cost) {
      toast.success(`Generation complete — ${formatUsd(cost.costUsd)}`);
    }
    if (result.incomplete) {
      const requested = formData
        ? formData.counts.flashcard +
          formData.counts.mcq +
          formData.counts.freeResponse
        : 0;
      toast.warning(
        `Generated ${result.questions.length} of ${requested} unique questions — your source material may be exhausted. Try expanding it before retrying.`,
        { duration: 8000 }
      );
    }
    setStep("preview");
  };

  const handleGenerationError = (err: string) => {
    toast.error(`Generation failed: ${err}`);
    setStep("input");
  };

  const handleSave = async () => {
    if (!formData || !generationResult) return;
    setIsSaving(true);

    try {
      if (isExpand && expandSetId) {
        const res = await fetch(`/api/study-sets/${expandSetId}/expand`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            sourceText: formData.sourceText,
            topics: generationResult.topics,
            questions: generationResult.questions,
          }),
        });
        if (!res.ok) {
          const data = (await res.json()) as { error?: string };
          toast.error(data.error ?? "Failed to add material");
          return;
        }
        toast.success("New material added!");
        router.push(`/study-sets/${expandSetId}`);
        return;
      }

      const res = await fetch("/api/study-sets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: formData.name,
          description: formData.description,
          sourceText: formData.sourceText,
          topics: generationResult.topics,
          questions: generationResult.questions,
        }),
      });

      const data = (await res.json()) as { id?: string; error?: string };
      if (!res.ok || !data.id) {
        toast.error(data.error ?? "Failed to save study set");
        return;
      }

      toast.success("Study set created!");
      router.push(`/study-sets/${data.id}`);
    } catch {
      toast.error("Save failed. Please try again.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleRegenerate = () => {
    if (!formData) return;
    setPendingData(formData);
    setConfirmOpen(true);
  };

  const totalQuestions = pendingData
    ? pendingData.counts.flashcard +
      pendingData.counts.mcq +
      pendingData.counts.freeResponse
    : 0;
  const estimate = pendingData
    ? estimateGenerationCost({
        sourceText: pendingData.sourceText,
        counts: pendingData.counts,
      })
    : null;

  return (
    <div className="max-w-2xl mx-auto">
      <div className="flex items-center justify-center gap-2 mb-8">
        {STEP_LABELS.map((label, i) => (
          <div key={label} className="flex items-center gap-2">
            <div className="flex items-center gap-2">
              <div
                className={`w-6 h-6 rounded-full text-xs font-semibold flex items-center justify-center transition-all ${
                  i < stepIndex
                    ? "bg-primary text-white"
                    : i === stepIndex
                    ? "bg-primary/20 text-primary border border-primary/40"
                    : "bg-white/[0.06] text-muted-foreground"
                }`}
              >
                {i < stepIndex ? "✓" : i + 1}
              </div>
              <span
                className={`text-xs font-medium transition-colors ${
                  i === stepIndex ? "text-foreground" : "text-muted-foreground"
                }`}
              >
                {label}
              </span>
            </div>
            {i < STEP_LABELS.length - 1 && (
              <div
                className={`w-8 h-px transition-all ${
                  i < stepIndex ? "bg-primary/50" : "bg-white/10"
                }`}
              />
            )}
          </div>
        ))}
      </div>

      <div className="glass rounded-2xl p-6">
        <AnimatePresence mode="wait">
          {step === "input" && (
            <motion.div
              key="input"
              initial={{ opacity: 0, x: -16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 16 }}
              transition={{ duration: 0.25 }}
            >
              <h2 className="text-lg font-semibold mb-5">
                {isExpand ? "Add Study Material" : "Create Study Set"}
              </h2>
              <TextInputStep
                mode={mode}
                onGenerate={handleGenerate}
                isLoading={false}
              />
            </motion.div>
          )}

          {step === "generating" && formData && (
            <motion.div
              key="generating"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
            >
              <GeneratingStep
                sourceText={formData.sourceText}
                counts={formData.counts}
                expandSetId={isExpand ? expandSetId : undefined}
                onComplete={handleGenerationComplete}
                onError={handleGenerationError}
              />
            </motion.div>
          )}

          {step === "preview" && generationResult && (
            <motion.div
              key="preview"
              initial={{ opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -16 }}
              transition={{ duration: 0.25 }}
            >
              <h2 className="text-lg font-semibold mb-5">
                {isExpand ? "Review & Add" : "Review & Save"}
              </h2>
              <PreviewStep
                result={generationResult}
                onSave={handleSave}
                onRegenerate={handleRegenerate}
                isSaving={isSaving}
                saveLabel={isExpand ? "Add to Study Set" : "Save Study Set"}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {estimate && (
        <CostConfirmDialog
          open={confirmOpen}
          onOpenChange={setConfirmOpen}
          title={isExpand ? "Add Material" : "Generate Study Set"}
          description={
            isExpand
              ? `Claude will generate ${totalQuestions} new question${totalQuestions === 1 ? "" : "s"} from this material and append them to your set.`
              : `Claude will analyze your material and generate ${totalQuestions} question${totalQuestions === 1 ? "" : "s"} across topics it identifies.`
          }
          estimate={estimate}
          confirmLabel={isExpand ? "Add Material" : "Generate"}
          onConfirm={proceedToGenerate}
        />
      )}
    </div>
  );
}
