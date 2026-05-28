"use client";

import { useState, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { FlipCard } from "./FlipCard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { RotateCcw } from "lucide-react";
import { ratingToQuality } from "@/lib/sm2";
import { cn } from "@/lib/utils";
import { useKeyboardShortcuts } from "@/hooks/useKeyboardShortcuts";
import type { SessionAnswer } from "@/types";
import type { StudyModeProps } from "../types";

type Rating = "hard" | "okay" | "easy";

const DIFFICULTY_LABELS: Record<number, string> = {
  1: "Easy", 2: "Easy", 3: "Medium", 4: "Hard", 5: "Hard",
};
const DIFFICULTY_COLORS: Record<number, string> = {
  1: "text-emerald-400 border-emerald-500/30 bg-emerald-500/5",
  2: "text-emerald-400 border-emerald-500/30 bg-emerald-500/5",
  3: "text-amber-400 border-amber-500/30 bg-amber-500/5",
  4: "text-red-400 border-red-500/30 bg-red-500/5",
  5: "text-red-400 border-red-500/30 bg-red-500/5",
};

/** Maps a flashcard self-rating to a uniform SessionAnswer. */
function ratingToAnswer(
  questionId: string,
  rating: Rating,
  timeSpent: number
): SessionAnswer {
  const quality = ratingToQuality(rating);
  return {
    questionId,
    userAnswer: rating,
    isCorrect: quality >= 3,
    score: Math.round((quality / 5) * 100),
    feedback: null,
    timeSpent,
    criteria: null,
  };
}

export function FlashcardSession({ questions, onComplete }: StudyModeProps) {
  const [index, setIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [answers, setAnswers] = useState<SessionAnswer[]>([]);
  const cardStartTime = useRef(Date.now());

  const current = questions[index];
  const progress = index / questions.length;

  const handleRating = (rating: Rating) => {
    if (!isFlipped) return;
    const answer = ratingToAnswer(
      current.id,
      rating,
      Date.now() - cardStartTime.current
    );
    const next = [...answers, answer];
    setAnswers(next);

    if (index + 1 >= questions.length) {
      onComplete(next);
      return;
    }

    setIsFlipped(false);
    setTimeout(() => {
      setIndex(index + 1);
      cardStartTime.current = Date.now();
    }, 80);
  };

  useKeyboardShortcuts({
    Space: () => setIsFlipped((f) => !f),
    "1": () => handleRating("hard"),
    "2": () => handleRating("okay"),
    "3": () => handleRating("easy"),
  });

  const CardFace = ({
    text,
    label,
    hint,
  }: {
    text: string;
    label: string;
    hint?: string;
  }) => (
    <div className="glass rounded-2xl min-h-[300px] flex flex-col items-center justify-center p-8 text-center gap-4">
      <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
        {label}
      </span>
      <p className="text-xl font-medium text-foreground leading-relaxed">{text}</p>
      {hint && <p className="text-xs text-muted-foreground mt-2">{hint}</p>}
    </div>
  );

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="space-y-2">
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>{index + 1} / {questions.length}</span>
          <Badge variant="outline" className={cn("text-xs", DIFFICULTY_COLORS[current.difficulty])}>
            {DIFFICULTY_LABELS[current.difficulty]}
          </Badge>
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
          initial={{ opacity: 0, x: 40 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -40 }}
          transition={{ duration: 0.25 }}
        >
          <FlipCard
            flipped={isFlipped}
            onFlip={() => setIsFlipped((f) => !f)}
            front={
              <CardFace
                text={current.front}
                label="Question"
                hint={!isFlipped ? "Tap or press Space to reveal" : undefined}
              />
            }
            back={<CardFace text={current.back} label="Answer" />}
          />
        </motion.div>
      </AnimatePresence>

      <AnimatePresence>
        {isFlipped && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
            className="flex gap-3"
          >
            <Button
              variant="outline"
              onClick={() => handleRating("hard")}
              className="flex-1 rounded-xl border-red-500/30 text-red-400 hover:bg-red-500/10 hover:border-red-500/50"
            >
              Hard <span className="ml-1.5 opacity-50 text-xs">1</span>
            </Button>
            <Button
              variant="outline"
              onClick={() => handleRating("okay")}
              className="flex-1 rounded-xl border-amber-500/30 text-amber-400 hover:bg-amber-500/10 hover:border-amber-500/50"
            >
              Okay <span className="ml-1.5 opacity-50 text-xs">2</span>
            </Button>
            <Button
              variant="outline"
              onClick={() => handleRating("easy")}
              className="flex-1 rounded-xl border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/10 hover:border-emerald-500/50"
            >
              Easy <span className="ml-1.5 opacity-50 text-xs">3</span>
            </Button>
          </motion.div>
        )}
      </AnimatePresence>

      {!isFlipped && (
        <p className="text-center text-xs text-muted-foreground">
          <RotateCcw className="h-3 w-3 inline mr-1" />
          Click the card or press Space to flip
        </p>
      )}
    </div>
  );
}
