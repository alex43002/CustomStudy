"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { ChevronDown, ChevronRight, Loader2, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { GenerationResult } from "@/types";

interface PreviewStepProps {
  result: GenerationResult;
  onSave: () => void;
  onRegenerate: () => void;
  isSaving: boolean;
  saveLabel?: string;
}

const TYPE_LABELS = { flashcard: "Flashcard", mcq: "MCQ", freeResponse: "Free Response" };
const TYPE_COLORS = {
  flashcard: "text-blue-400 border-blue-500/30 bg-blue-500/5",
  mcq: "text-violet-400 border-violet-500/30 bg-violet-500/5",
  freeResponse: "text-emerald-400 border-emerald-500/30 bg-emerald-500/5",
};

export function PreviewStep({
  result,
  onSave,
  onRegenerate,
  isSaving,
  saveLabel = "Save Study Set",
}: PreviewStepProps) {
  const [expandedTopics, setExpandedTopics] = useState<Set<string>>(new Set());

  const flashcardCount = result.questions.filter((q) => q.type === "flashcard").length;
  const mcqCount = result.questions.filter((q) => q.type === "mcq").length;
  const frCount = result.questions.filter((q) => q.type === "freeResponse").length;

  const toggleTopic = (name: string) => {
    setExpandedTopics((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  };

  return (
    <div className="space-y-6">
      {/* Summary badges */}
      <div className="flex flex-wrap gap-2">
        <Badge variant="outline" className={TYPE_COLORS.flashcard}>
          {flashcardCount} Flashcards
        </Badge>
        <Badge variant="outline" className={TYPE_COLORS.mcq}>
          {mcqCount} MCQ
        </Badge>
        <Badge variant="outline" className={TYPE_COLORS.freeResponse}>
          {frCount} Free Response
        </Badge>
        <Badge variant="outline" className="text-muted-foreground">
          {result.topics.length} Topics
        </Badge>
      </div>

      {/* Topics accordion */}
      <div className="space-y-2 max-h-[360px] overflow-y-auto scrollbar-thin pr-1">
        {result.topics.map((topic, i) => {
          const isOpen = expandedTopics.has(topic.name);
          const topicQuestions = result.questions.filter(
            (q) => q.topicName === topic.name
          );

          return (
            <motion.div
              key={topic.name}
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.04 }}
              className="glass rounded-xl overflow-hidden"
            >
              <button
                onClick={() => toggleTopic(topic.name)}
                className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-white/[0.03] transition-colors"
              >
                {isOpen ? (
                  <ChevronDown className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                ) : (
                  <ChevronRight className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                )}
                <span className="font-medium text-sm text-foreground flex-1">{topic.name}</span>
                <span className="text-xs text-muted-foreground">
                  {topicQuestions.length} questions
                </span>
              </button>

              {isOpen && (
                <div className="px-4 pb-3 space-y-1.5 border-t border-white/[0.06]">
                  <div className="flex flex-wrap gap-1 pt-2 pb-1">
                    {topic.subtopics.map((s) => (
                      <span
                        key={s}
                        className="text-[10px] px-2 py-0.5 rounded-full bg-white/[0.04] text-muted-foreground border border-white/[0.06]"
                      >
                        {s}
                      </span>
                    ))}
                  </div>
                  {topicQuestions.slice(0, 3).map((q, qi) => (
                    <div key={qi} className="flex items-start gap-2 py-1">
                      <Badge
                        variant="outline"
                        className={cn("text-[10px] px-1.5 py-0 flex-shrink-0 mt-0.5", TYPE_COLORS[q.type])}
                      >
                        {TYPE_LABELS[q.type]}
                      </Badge>
                      <p className="text-xs text-muted-foreground line-clamp-2">{q.front}</p>
                    </div>
                  ))}
                  {topicQuestions.length > 3 && (
                    <p className="text-xs text-muted-foreground pl-14">
                      +{topicQuestions.length - 3} more…
                    </p>
                  )}
                </div>
              )}
            </motion.div>
          );
        })}
      </div>

      {/* Actions */}
      <div className="flex gap-3 pt-2">
        <Button
          variant="outline"
          onClick={onRegenerate}
          disabled={isSaving}
          className="flex-1 rounded-xl border-white/10"
        >
          Regenerate
        </Button>
        <Button
          onClick={onSave}
          disabled={isSaving}
          className="flex-1 gap-2 rounded-xl"
        >
          {isSaving ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <CheckCircle2 className="h-4 w-4" />
          )}
          {isSaving ? "Saving…" : saveLabel}
        </Button>
      </div>
    </div>
  );
}
