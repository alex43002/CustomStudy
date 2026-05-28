"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronDown, Check, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { CriteriaBreakdown } from "./CriteriaBreakdown";
import { AnswerExplainBlock } from "./AnswerExplainBlock";
import { cn } from "@/lib/utils";
import type { Question, SessionAnswer } from "@/types";

interface AnswerReviewProps {
  questions: Question[];
  answers: SessionAnswer[];
  defaultExpanded?: boolean;
}

export function AnswerReview({ questions, answers, defaultExpanded = false }: AnswerReviewProps) {
  const [expanded, setExpanded] = useState<Set<number>>(
    defaultExpanded ? new Set(answers.map((_, i) => i)) : new Set()
  );

  const toggle = (i: number) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });
  };

  return (
    <div className="space-y-2">
      {answers.map((answer, i) => {
        const question = questions.find((q) => q.id === answer.questionId);
        if (!question) return null;
        const isOpen = expanded.has(i);

        return (
          <motion.div
            key={i}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.03 }}
            className="glass rounded-xl overflow-hidden"
          >
            <button
              onClick={() => toggle(i)}
              className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-white/[0.03] transition-colors"
            >
              <div className={cn(
                "w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0",
                answer.isCorrect
                  ? "bg-emerald-500/20 text-emerald-400"
                  : "bg-red-500/20 text-red-400"
              )}>
                {answer.isCorrect ? (
                  <Check className="h-3 w-3" />
                ) : (
                  <X className="h-3 w-3" />
                )}
              </div>
              <span className="flex-1 text-sm text-foreground line-clamp-1">
                {question.front}
              </span>
              {answer.score !== null && (
                <Badge
                  variant="outline"
                  className={cn(
                    "text-xs",
                    answer.score >= 70
                      ? "text-emerald-400 border-emerald-500/30"
                      : "text-red-400 border-red-500/30"
                  )}
                >
                  {answer.score}%
                </Badge>
              )}
              <ChevronDown
                className={cn(
                  "h-3.5 w-3.5 text-muted-foreground transition-transform",
                  isOpen && "rotate-180"
                )}
              />
            </button>

            <AnimatePresence>
              {isOpen && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className="border-t border-white/[0.06] overflow-hidden"
                >
                  <div className="px-4 py-3 space-y-3">
                    {answer.userAnswer && (
                      <div>
                        <p className="text-xs text-muted-foreground mb-1">Your answer</p>
                        <p className="text-sm text-foreground">{answer.userAnswer}</p>
                      </div>
                    )}
                    {!answer.isCorrect && (
                      <div>
                        <p className="text-xs text-muted-foreground mb-1">Model answer</p>
                        <p className="text-sm text-emerald-400">{question.back}</p>
                      </div>
                    )}
                    {answer.criteria && answer.criteria.length > 0 && (
                      <div className="pt-1 border-t border-white/[0.06]">
                        <p className="text-xs text-muted-foreground mb-2">
                          Score breakdown
                        </p>
                        <CriteriaBreakdown criteria={answer.criteria} />
                      </div>
                    )}
                    {answer.feedback && (
                      <div className="pt-1 border-t border-white/[0.06]">
                        <p className="text-xs text-muted-foreground mb-1">Feedback</p>
                        <p className="text-xs text-foreground/80 leading-relaxed">{answer.feedback}</p>
                      </div>
                    )}
                    <AnswerExplainBlock
                      question={question}
                      studentAnswer={answer.userAnswer || null}
                    />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        );
      })}
    </div>
  );
}
