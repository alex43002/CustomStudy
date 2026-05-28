"use client";

import { useState, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Check, X, ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { useKeyboardShortcuts } from "@/hooks/useKeyboardShortcuts";
import { RubricButton } from "@/components/rubric/RubricSummary";
import { RUBRICS } from "@/lib/rubrics";
import type { SessionAnswer } from "@/types";
import type { StudyModeProps } from "../types";

export function QuizSession({ questions, onComplete }: StudyModeProps) {
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [answered, setAnswered] = useState(false);
  const [answers, setAnswers] = useState<SessionAnswer[]>([]);
  const startTime = useRef(Date.now());

  const current = questions[index];
  const progress = index / questions.length;

  const isCorrectOption = (option: string): boolean =>
    option === current.back ||
    current.options.indexOf(option) === current.options.indexOf(current.back);

  const handleSelect = (option: string) => {
    if (answered) return;
    setSelected(option);
    setAnswered(true);
    setAnswers((prev) => [
      ...prev,
      {
        questionId: current.id,
        userAnswer: option,
        isCorrect: isCorrectOption(option),
        score: isCorrectOption(option) ? 100 : 0,
        feedback: null,
        timeSpent: Date.now() - startTime.current,
        criteria: null,
      },
    ]);
  };

  const handleNext = () => {
    if (!answered) return;
    if (index + 1 >= questions.length) {
      onComplete(answers);
      return;
    }
    setSelected(null);
    setAnswered(false);
    startTime.current = Date.now();
    setIndex(index + 1);
  };

  useKeyboardShortcuts({
    "1": () => current.options[0] && handleSelect(current.options[0]),
    "2": () => current.options[1] && handleSelect(current.options[1]),
    "3": () => current.options[2] && handleSelect(current.options[2]),
    "4": () => current.options[3] && handleSelect(current.options[3]),
    Enter: handleNext,
    ArrowRight: handleNext,
  });

  const getOptionStyle = (option: string): string => {
    if (!answered) return "glass glass-hover";
    if (isCorrectOption(option))
      return "bg-emerald-500/10 border-emerald-500/40 text-emerald-400";
    if (option === selected)
      return "bg-red-500/10 border-red-500/40 text-red-400";
    return "glass opacity-50";
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="space-y-2">
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>Question {index + 1} of {questions.length}</span>
          <div className="flex items-center gap-3">
            <span className="text-xs">
              {answers.filter((a) => a.isCorrect).length} correct
            </span>
            <RubricButton rubric={RUBRICS.quiz} />
          </div>
        </div>
        <div className="h-1 rounded-full bg-white/[0.06]">
          <motion.div
            className="h-full rounded-full bg-primary"
            animate={{ width: `${progress * 100}%` }}
            transition={{ duration: 0.3 }}
          />
        </div>
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={index}
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -16 }}
          transition={{ duration: 0.25 }}
          className="space-y-4"
        >
          <div className="glass rounded-2xl p-6">
            <p className="text-lg font-medium text-foreground leading-relaxed">
              {current.front}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-2.5">
            {current.options.map((option, i) => {
              const correct = answered && isCorrectOption(option);
              const wrong = answered && option === selected && !correct;
              return (
                <motion.button
                  key={option}
                  onClick={() => handleSelect(option)}
                  disabled={answered}
                  whileHover={!answered ? { scale: 1.01 } : {}}
                  whileTap={!answered ? { scale: 0.99 } : {}}
                  className={cn(
                    "flex items-center gap-3 p-4 rounded-xl border text-left transition-all",
                    getOptionStyle(option)
                  )}
                >
                  <span className="w-6 h-6 rounded-full border border-current/30 flex items-center justify-center text-xs font-medium flex-shrink-0">
                    {correct ? (
                      <Check className="h-3 w-3" />
                    ) : wrong ? (
                      <X className="h-3 w-3" />
                    ) : (
                      String.fromCharCode(65 + i)
                    )}
                  </span>
                  <span className="text-sm">{option}</span>
                </motion.button>
              );
            })}
          </div>
        </motion.div>
      </AnimatePresence>

      <AnimatePresence>
        {answered && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
          >
            <Button onClick={handleNext} className="w-full gap-2 rounded-xl">
              {index + 1 >= questions.length ? "See Results" : "Next Question"}
              <ArrowRight className="h-4 w-4" />
            </Button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
