"use client";

import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { ScoreGauge } from "./ScoreGauge";
import { AnswerReview } from "./AnswerReview";
import { RubricSummary } from "@/components/rubric/RubricSummary";
import { Button } from "@/components/ui/button";
import { RotateCcw, BookOpen, Clock, Layers } from "lucide-react";
import { getModeRubric, RUBRICS } from "@/lib/rubrics";
import type { Question, SessionAnswer, SessionType } from "@/types";
import type { PerSetResult } from "@/lib/services/SessionService";

interface ScoreScreenProps {
  studySetId: string;
  mode: SessionType;
  questions: Question[];
  answers: SessionAnswer[];
  score: number;
  durationMs: number;
  /** Per-set breakdown for cross-set "Daily Review" sessions. */
  perSet?: PerSetResult[];
}

const MODE_LABELS: Record<SessionType, string> = {
  flashcard: "Flashcards",
  mcq: "Multiple Choice",
  freeResponse: "Free Response",
  adaptive: "Adaptive",
};

const RATINGS: { key: string; label: string; cls: string }[] = [
  { key: "easy", label: "Easy", cls: "text-emerald-400 border-emerald-500/30 bg-emerald-500/5" },
  { key: "okay", label: "Okay", cls: "text-amber-400 border-amber-500/30 bg-amber-500/5" },
  { key: "hard", label: "Hard", cls: "text-red-400 border-red-500/30 bg-red-500/5" },
];

export function ScoreScreen({
  studySetId,
  mode,
  questions,
  answers,
  score,
  durationMs,
  perSet,
}: ScoreScreenProps) {
  const router = useRouter();
  const correct = answers.filter((a) => a.isCorrect).length;
  const total = answers.length;
  const durationMin = Math.round(durationMs / 60_000);
  const durationSec = Math.round((durationMs % 60_000) / 1000);
  const isSelfRated = mode === "flashcard" || mode === "adaptive";
  const isCrossSet = !studySetId; // empty string ⇒ cross-set review

  const ratingCounts = RATINGS.map((r) => ({
    ...r,
    count: answers.filter((a) => a.userAnswer === r.key).length,
  }));

  return (
    <div className="max-w-2xl mx-auto space-y-8 pb-16">
      {/* Score header */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="glass rounded-2xl p-8 flex flex-col items-center gap-6"
      >
        {isSelfRated ? (
          <div className="w-full space-y-4">
            <div className="text-center space-y-1">
              <h2 className="text-xl font-bold text-foreground">Session Complete</h2>
              <p className="text-sm text-muted-foreground">
                {total} {total === 1 ? "card" : "cards"} reviewed · {MODE_LABELS[mode]}
              </p>
            </div>
            <div className="grid grid-cols-3 gap-3">
              {ratingCounts.map((r) => (
                <div
                  key={r.key}
                  className={`rounded-xl border p-4 text-center ${r.cls}`}
                >
                  <p className="text-2xl font-bold">{r.count}</p>
                  <p className="text-xs mt-0.5">{r.label}</p>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <>
            <ScoreGauge score={score} />
            <div className="text-center space-y-1">
              <h2 className="text-xl font-bold text-foreground">Session Complete</h2>
              <p className="text-sm text-muted-foreground">
                {correct} of {total} correct · {MODE_LABELS[mode]}
              </p>
            </div>
          </>
        )}

        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Clock className="h-3.5 w-3.5" />
          {durationMin > 0 ? `${durationMin}m ` : ""}
          {durationSec}s
        </div>

        <RubricSummary rubric={getModeRubric(mode)} className="w-full" />
      </motion.div>

      {/* Per-set breakdown for cross-set reviews */}
      {perSet && perSet.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.1 }}
          className="glass rounded-2xl p-5"
        >
          <div className="flex items-center gap-2 mb-3">
            <Layers className="h-4 w-4 text-primary" />
            <h3 className="text-sm font-semibold text-foreground">
              Reviewed across these sets
            </h3>
          </div>
          <ul className="space-y-1.5">
            {perSet.map((p) => (
              <li
                key={p.studySetId}
                className="flex items-center justify-between text-sm"
              >
                <span className="text-foreground/85 truncate flex-1 pr-4">
                  {p.studySetName}
                </span>
                <span className="text-xs text-muted-foreground tabular-nums">
                  {p.correctCount} / {p.totalAnswers} correct · {p.score}%
                </span>
              </li>
            ))}
          </ul>
        </motion.div>
      )}

      {/* Answer review */}
      {answers.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.15 }}
          className="space-y-3"
        >
          <h3 className="text-sm font-semibold text-foreground">Answer Review</h3>
          {mode === "freeResponse" && (
            <RubricSummary rubric={RUBRICS.freeResponseQuestion} />
          )}
          <AnswerReview
            questions={questions}
            answers={answers}
            defaultExpanded={mode === "freeResponse"}
          />
        </motion.div>
      )}

      {/* Actions */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.3 }}
        className="flex gap-3"
      >
        <Button
          variant="outline"
          onClick={() =>
            router.push(
              isCrossSet
                ? "/review"
                : `/study-sets/${studySetId}/study?mode=${mode}&count=${questions.length}`
            )
          }
          className="flex-1 gap-2 rounded-xl border-white/10"
        >
          <RotateCcw className="h-4 w-4" />
          {isCrossSet ? "Review Again" : "Study Again"}
        </Button>
        <Button
          onClick={() => router.push(isCrossSet ? "/" : `/study-sets/${studySetId}`)}
          className="flex-1 gap-2 rounded-xl"
        >
          <BookOpen className="h-4 w-4" />
          {isCrossSet ? "Back to Dashboard" : "Back to Study Set"}
        </Button>
      </motion.div>
    </div>
  );
}
