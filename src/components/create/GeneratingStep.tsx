"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { BookOpen } from "lucide-react";
import { reportClientError } from "@/lib/clientLogger";
import type { AIUsage } from "@/lib/pricing";
import type { GenerationResult, GenerationCounts } from "@/types";

const MESSAGES = [
  "Analyzing your material…",
  "Identifying key topics…",
  "Generating flashcards…",
  "Creating quiz questions…",
  "Building free-response questions…",
  "Filling in any unique questions still needed…",
  "Finalizing your study set…",
];

interface GeneratingStepProps {
  sourceText: string;
  counts: GenerationCounts;
  /** Set when expanding an existing set — its questions are excluded as duplicates. */
  expandSetId?: string;
  onComplete: (result: GenerationResult, cost: AIUsage | null) => void;
  onError: (err: string) => void;
}

export function GeneratingStep({
  sourceText,
  counts,
  expandSetId,
  onComplete,
  onError,
}: GeneratingStepProps) {
  const [msgIndex, setMsgIndex] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setMsgIndex((i) => Math.min(i + 1, MESSAGES.length - 1));
    }, 2200);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    let cancelled = false;

    const fail = (message: string, fields?: Record<string, unknown>) => {
      reportClientError("GeneratingStep", message, fields);
      onError(message);
    };

    async function run() {
      try {
        const res = await fetch("/api/generate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sourceText, counts, excludeSetId: expandSetId }),
        });

        const data = (await res.json().catch(() => ({}))) as
          | (GenerationResult & { cost?: AIUsage | null; error?: string })
          | { error?: string; cost?: AIUsage | null };

        if (cancelled) return;

        if (!res.ok) {
          fail(data.error ?? "Generation failed", { httpStatus: res.status });
          return;
        }

        const result = data as GenerationResult & {
          cost?: AIUsage | null;
        };
        if (!result.questions || result.questions.length === 0) {
          fail("No questions were generated. Try adding more content.");
          return;
        }
        onComplete(result, result.cost ?? null);
      } catch (err) {
        if (!cancelled) {
          fail(err instanceof Error ? err.message : "Generation failed", {
            stack: err instanceof Error ? err.stack : undefined,
          });
        }
      }
    }

    run();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="flex flex-col items-center justify-center py-16 gap-8">
      {/* Animated logo */}
      <div className="relative">
        <motion.div
          animate={{ scale: [1, 1.1, 1], opacity: [0.6, 1, 0.6] }}
          transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
          className="w-20 h-20 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center"
        >
          <BookOpen className="h-9 w-9 text-primary" />
        </motion.div>
        {/* Orbit dot */}
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 3, repeat: Infinity, ease: "linear" }}
          className="absolute inset-0"
          style={{ transformOrigin: "50% 50%" }}
        >
          <div className="absolute -top-1 left-1/2 -translate-x-1/2 w-2 h-2 rounded-full bg-primary" />
        </motion.div>
      </div>

      {/* Cycling messages */}
      <div className="h-6 flex items-center">
        <AnimatePresence mode="wait">
          <motion.p
            key={msgIndex}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.3 }}
            className="text-sm text-muted-foreground"
          >
            {MESSAGES[msgIndex]}
          </motion.p>
        </AnimatePresence>
      </div>

      {/* Progress dots */}
      <div className="flex gap-1.5">
        {[0, 1, 2].map((i) => (
          <motion.div
            key={i}
            animate={{ opacity: [0.3, 1, 0.3] }}
            transition={{ duration: 1.2, repeat: Infinity, delay: i * 0.3 }}
            className="w-1.5 h-1.5 rounded-full bg-primary"
          />
        ))}
      </div>
    </div>
  );
}
