"use client";

import { useState, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { FlipCard } from "../flashcard/FlipCard";
import { Button } from "@/components/ui/button";
import { Zap } from "lucide-react";
import { ratingToQuality } from "@/lib/sm2";
import { useKeyboardShortcuts } from "@/hooks/useKeyboardShortcuts";
import type { Question, SessionAnswer } from "@/types";
import type { StudyModeProps } from "../types";

type Rating = "hard" | "okay" | "easy";

export function AdaptiveSession({ questions, onComplete }: StudyModeProps) {
  const [queue, setQueue] = useState<Question[]>([...questions]);
  const [index, setIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [answers, setAnswers] = useState<SessionAnswer[]>([]);
  const startTime = useRef(Date.now());

  const current = queue[index];
  const total = questions.length;
  const uniqueAnswered = new Set(answers.map((a) => a.questionId)).size;
  const progress = Math.min(uniqueAnswered / total, 1);

  const handleRating = (rating: Rating) => {
    if (!isFlipped || !current) return;

    const quality = ratingToQuality(rating);
    const isCorrect = quality >= 3;
    const answer: SessionAnswer = {
      questionId: current.id,
      userAnswer: rating,
      isCorrect,
      score: isCorrect ? Math.round((quality / 5) * 100) : 0,
      feedback: null,
      timeSpent: Date.now() - startTime.current,
      criteria: null,
    };
    const nextAnswers = [...answers, answer];
    setAnswers(nextAnswers);

    // Re-queue a missed card a few positions later for another pass.
    const nextQueue = [...queue];
    if (quality < 3 && index < nextQueue.length - 1) {
      const reInsertAt = Math.min(index + 3, nextQueue.length);
      nextQueue.splice(reInsertAt, 0, current);
    }

    const doneUnique = new Set(nextAnswers.map((a) => a.questionId)).size;
    if (doneUnique >= total || index + 1 >= nextQueue.length) {
      onComplete(nextAnswers);
      return;
    }

    setIsFlipped(false);
    setTimeout(() => {
      setQueue(nextQueue);
      setIndex(index + 1);
      startTime.current = Date.now();
    }, 80);
  };

  useKeyboardShortcuts({
    Space: () => setIsFlipped((f) => !f),
    "1": () => handleRating("hard"),
    "2": () => handleRating("okay"),
    "3": () => handleRating("easy"),
  });

  if (!current) return null;

  const CardFace = ({ text, label }: { text: string; label: string }) => (
    <div className="glass rounded-2xl min-h-[280px] flex flex-col items-center justify-center p-8 text-center gap-4">
      <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
        {label}
      </span>
      <p className="text-xl font-medium text-foreground leading-relaxed">{text}</p>
      {label === "Question" && (
        <p className="text-xs text-muted-foreground mt-2">Tap or press Space to reveal</p>
      )}
    </div>
  );

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Zap className="h-4 w-4 text-primary" />
          <span className="text-sm font-medium text-foreground">Adaptive Mode</span>
        </div>
        <span className="text-sm text-muted-foreground">
          {uniqueAnswered} / {total} unique
        </span>
      </div>

      <div className="h-1 rounded-full bg-white/[0.06]">
        <motion.div
          className="h-full rounded-full bg-primary"
          animate={{ width: `${progress * 100}%` }}
          transition={{ duration: 0.3 }}
        />
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={`${current.id}-${index}`}
          initial={{ opacity: 0, scale: 0.97 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.97 }}
          transition={{ duration: 0.2 }}
        >
          <FlipCard
            flipped={isFlipped}
            onFlip={() => setIsFlipped((f) => !f)}
            front={<CardFace text={current.front} label="Question" />}
            back={<CardFace text={current.back} label="Answer" />}
          />
        </motion.div>
      </AnimatePresence>

      <AnimatePresence>
        {isFlipped && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="flex gap-3"
          >
            <Button
              variant="outline"
              onClick={() => handleRating("hard")}
              className="flex-1 rounded-xl border-red-500/30 text-red-400 hover:bg-red-500/10"
            >
              Hard <span className="ml-1.5 opacity-50 text-xs">1</span>
            </Button>
            <Button
              variant="outline"
              onClick={() => handleRating("okay")}
              className="flex-1 rounded-xl border-amber-500/30 text-amber-400 hover:bg-amber-500/10"
            >
              Okay <span className="ml-1.5 opacity-50 text-xs">2</span>
            </Button>
            <Button
              variant="outline"
              onClick={() => handleRating("easy")}
              className="flex-1 rounded-xl border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/10"
            >
              Easy <span className="ml-1.5 opacity-50 text-xs">3</span>
            </Button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
