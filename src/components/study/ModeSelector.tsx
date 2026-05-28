"use client";

import { motion } from "framer-motion";
import { FlipHorizontal2, ListChecks, FileText, Zap } from "lucide-react";
import { cn } from "@/lib/utils";
import type { SessionType } from "@/types";

interface ModeSelectorProps {
  selected: SessionType | null;
  onSelect: (mode: SessionType) => void;
  questionCounts: { flashcard: number; mcq: number; freeResponse: number };
}

const MODES: {
  type: SessionType;
  label: string;
  description: string;
  icon: React.ElementType;
  color: string;
  maxLabel: string;
}[] = [
  {
    type: "flashcard",
    label: "Flashcards",
    description: "Flip cards, self-rate your recall",
    icon: FlipHorizontal2,
    color: "text-blue-400 bg-blue-500/10 border-blue-500/20",
    maxLabel: "All cards",
  },
  {
    type: "mcq",
    label: "Multiple Choice",
    description: "4-option quiz, auto-graded",
    icon: ListChecks,
    color: "text-violet-400 bg-violet-500/10 border-violet-500/20",
    maxLabel: "Up to 25",
  },
  {
    type: "freeResponse",
    label: "Free Response",
    description: "Write answers, AI grades with rubric",
    icon: FileText,
    color: "text-emerald-400 bg-emerald-500/10 border-emerald-500/20",
    maxLabel: "Up to 50",
  },
  {
    type: "adaptive",
    label: "Adaptive",
    description: "SM-2 spaced repetition, focuses on weak spots",
    icon: Zap,
    color: "text-amber-400 bg-amber-500/10 border-amber-500/20",
    maxLabel: "Adaptive",
  },
];

export function ModeSelector({ selected, onSelect, questionCounts }: ModeSelectorProps) {
  return (
    <div className="grid grid-cols-2 gap-3">
      {MODES.map((mode, i) => {
        const Icon = mode.icon;
        const isSelected = selected === mode.type;
        const count =
          mode.type === "flashcard" ? questionCounts.flashcard
          : mode.type === "mcq" ? questionCounts.mcq
          : mode.type === "freeResponse" ? questionCounts.freeResponse
          : questionCounts.flashcard + questionCounts.mcq + questionCounts.freeResponse;
        const isEmpty = count === 0;

        return (
          <motion.button
            key={mode.type}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.06 }}
            whileHover={isEmpty ? undefined : { scale: 1.02 }}
            whileTap={isEmpty ? undefined : { scale: 0.98 }}
            onClick={() => {
              if (isEmpty) return;
              onSelect(mode.type);
            }}
            disabled={isEmpty}
            aria-disabled={isEmpty}
            className={cn(
              "text-left p-4 rounded-2xl border transition-all",
              isEmpty
                ? "glass opacity-50 cursor-not-allowed"
                : isSelected
                ? "glass-active"
                : "glass glass-hover"
            )}
          >
            <div className={cn("w-9 h-9 rounded-xl flex items-center justify-center mb-3 border", mode.color)}>
              <Icon className="h-4.5 w-4.5 h-[18px] w-[18px]" />
            </div>
            <p className="font-semibold text-sm text-foreground">{mode.label}</p>
            <p className="text-xs text-muted-foreground mt-0.5 leading-snug">{mode.description}</p>
            <p className="text-xs text-muted-foreground mt-2 opacity-60">
              {isEmpty
                ? "No questions yet — generate or add some"
                : `${count} questions · ${mode.maxLabel}`}
            </p>
          </motion.button>
        );
      })}
    </div>
  );
}
