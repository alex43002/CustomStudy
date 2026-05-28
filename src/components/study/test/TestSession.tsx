"use client";

import { useState, useRef, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, ArrowRight, Brain } from "lucide-react";
import { RubricButton } from "@/components/rubric/RubricSummary";
import { RUBRICS } from "@/lib/rubrics";
import { CostNotice } from "@/components/ai/CostNotice";
import { CostConfirmDialog } from "@/components/ai/CostConfirmDialog";
import {
  estimateGradingCost,
  formatUsd,
  type AIUsage,
} from "@/lib/pricing";
import type { SessionAnswer, GradeRequest, GradeResult } from "@/types";
import type { StudyModeProps } from "../types";

/** Heuristic per-answer length used for the pre-test heads-up estimate. */
const HEURISTIC_STUDENT_CHARS_PER_ANSWER = 200;

export function TestSession({ questions, onComplete }: StudyModeProps) {
  type RawAnswer = {
    questionId: string;
    question: string;
    modelAnswer: string;
    userAnswer: string;
    timeSpent: number;
  };

  const [index, setIndex] = useState(0);
  const [input, setInput] = useState("");
  const [rawAnswers, setRawAnswers] = useState<RawAnswer[]>([]);
  const [isGrading, setIsGrading] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  /** Batch staged for grading after confirm — null when no submit is pending. */
  const [pendingBatch, setPendingBatch] = useState<RawAnswer[] | null>(null);
  const startTime = useRef(Date.now());

  const current = questions[index];

  /** Heads-up estimate before the test starts — student answers unknown yet. */
  const headsUpEstimate = useMemo(() => {
    return estimateGradingCost({
      answerCount: questions.length,
      totalQuestionChars: questions.reduce((s, q) => s + q.front.length, 0),
      totalModelAnswerChars: questions.reduce((s, q) => s + q.back.length, 0),
      totalStudentAnswerChars:
        HEURISTIC_STUDENT_CHARS_PER_ANSWER * questions.length,
    });
  }, [questions]);

  const handleNext = () => {
    const timeSpent = Date.now() - startTime.current;
    const finalRaw: RawAnswer = {
      questionId: current.id,
      question: current.front,
      modelAnswer: current.back,
      userAnswer: input.trim(),
      timeSpent,
    };

    if (index + 1 >= questions.length) {
      // Final question — stage the full batch and confirm the grading cost
      // before firing. (Don't mutate rawAnswers yet so a cancel-then-edit works.)
      setPendingBatch([...rawAnswers, finalRaw]);
      setConfirmOpen(true);
      return;
    }

    setRawAnswers([...rawAnswers, finalRaw]);
    setInput("");
    startTime.current = Date.now();
    setIndex(index + 1);
  };

  /** Refined estimate at submit time using the real student-answer lengths. */
  const finalEstimate = useMemo(() => {
    if (!pendingBatch) return headsUpEstimate;
    return estimateGradingCost({
      answerCount: pendingBatch.length,
      totalQuestionChars: pendingBatch.reduce(
        (s, a) => s + a.question.length,
        0
      ),
      totalModelAnswerChars: pendingBatch.reduce(
        (s, a) => s + a.modelAnswer.length,
        0
      ),
      totalStudentAnswerChars: pendingBatch.reduce(
        (s, a) => s + a.userAnswer.length,
        0
      ),
    });
  }, [pendingBatch, headsUpEstimate]);

  const handleConfirmGrade = () => {
    if (!pendingBatch) return;
    const batch = pendingBatch;
    setPendingBatch(null);
    setRawAnswers(batch); // commit the final answer into history
    gradeAll(batch);
  };

  const gradeAll = async (allAnswers: RawAnswer[]) => {
    setIsGrading(true);
    try {
      const gradeRequests: GradeRequest[] = allAnswers.map((a, i) => ({
        questionIndex: i,
        question: a.question,
        modelAnswer: a.modelAnswer,
        studentAnswer: a.userAnswer,
      }));

      const res = await fetch("/api/grade", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answers: gradeRequests }),
      });

      const body = (await res.json()) as {
        grades: GradeResult[];
        cost?: AIUsage | null;
      };
      const grades = body.grades;
      if (body.cost) {
        toast.success(`Graded — ${formatUsd(body.cost.costUsd)}`);
      }

      const sessionAnswers: SessionAnswer[] = allAnswers.map((a, i) => {
        const grade = grades.find((g) => g.questionIndex === i);
        return {
          questionId: a.questionId,
          userAnswer: a.userAnswer,
          isCorrect: grade?.isCorrect ?? false,
          score: grade?.score ?? 0,
          feedback: grade?.feedback ?? null,
          timeSpent: a.timeSpent,
          criteria: grade?.criteria ?? null,
        };
      });

      onComplete(sessionAnswers);
    } catch {
      // Fallback: mark all as ungraded
      const sessionAnswers: SessionAnswer[] = allAnswers.map((a) => ({
        questionId: a.questionId,
        userAnswer: a.userAnswer,
        isCorrect: false,
        score: 0,
        feedback: "Grading failed. Please try again.",
        timeSpent: a.timeSpent,
        criteria: null,
      }));
      onComplete(sessionAnswers);
    } finally {
      setIsGrading(false);
    }
  };

  if (isGrading) {
    return (
      <div className="max-w-2xl mx-auto flex flex-col items-center justify-center py-20 gap-6">
        <motion.div
          animate={{ scale: [1, 1.08, 1] }}
          transition={{ duration: 1.5, repeat: Infinity }}
          className="w-16 h-16 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center"
        >
          <Brain className="h-8 w-8 text-primary" />
        </motion.div>
        <div className="text-center space-y-2">
          <p className="font-semibold text-foreground">Grading with AI…</p>
          <p className="text-sm text-muted-foreground">
            Evaluating {rawAnswers.length} answers against the rubric
          </p>
        </div>
        <Loader2 className="h-5 w-5 text-primary animate-spin" />
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <CostNotice
        label="AI grading at the end of this test"
        estimate={headsUpEstimate}
      />

      {/* Progress */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>Question {index + 1} of {questions.length}</span>
          <RubricButton rubric={RUBRICS.test} label="Grading rubric" />
        </div>
        <div className="h-1 rounded-full bg-white/[0.06]">
          <motion.div
            className="h-full rounded-full bg-primary"
            animate={{ width: `${((index) / questions.length) * 100}%` }}
            transition={{ duration: 0.3 }}
          />
        </div>
      </div>

      {/* Question + answer area */}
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

          <Textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if ((e.ctrlKey || e.metaKey) && e.key === "Enter" && input.trim()) {
                e.preventDefault();
                handleNext();
              }
            }}
            placeholder="Write your answer here…"
            className="min-h-[160px] bg-muted/50 border-white/10 focus-visible:ring-primary/40 resize-none text-sm scrollbar-thin"
            autoFocus
          />
        </motion.div>
      </AnimatePresence>

      <Button
        onClick={handleNext}
        disabled={!input.trim()}
        className="w-full gap-2 rounded-xl"
      >
        {index + 1 >= questions.length ? "Submit & Grade" : "Next Question"}
        <ArrowRight className="h-4 w-4" />
        <span className="ml-1 opacity-50 text-xs">Ctrl+↵</span>
      </Button>

      <CostConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Grade Test"
        description={`Claude will grade your ${questions.length} answer${questions.length === 1 ? "" : "s"} against the rubric. You'll see per-criterion scores and feedback when it's done.`}
        estimate={finalEstimate}
        confirmLabel="Grade Test"
        onConfirm={handleConfirmGrade}
      />
    </div>
  );
}
