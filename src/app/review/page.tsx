"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Navbar } from "@/components/layout/Navbar";
import { FlashcardSession } from "@/components/study/flashcard/FlashcardSession";
import { ScoreScreen } from "@/components/score/ScoreScreen";
import type { Question, SessionAnswer } from "@/types";
import type { CrossSetReviewResult } from "@/lib/services/SessionService";

const PAGE_SIZE = 20;

/**
 * Cross-set "Daily Review" — pulls the SM-2 due queue across every set and
 * runs it as a flashcard-mode session. On completion, posts per-set mini-
 * sessions and renders the score screen with a per-set breakdown.
 */
export default function ReviewPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [completed, setCompleted] = useState(false);
  const [result, setResult] = useState<CrossSetReviewResult | null>(null);
  const startedAt = useRef(Date.now());
  const finishedAt = useRef(0);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const res = await fetch(`/api/review/due?limit=${PAGE_SIZE}`);
        if (!res.ok) throw new Error();
        const body = (await res.json()) as {
          questions: Question[];
          total: number;
          setCount: number;
        };
        if (cancelled) return;
        if (!Array.isArray(body.questions) || body.questions.length === 0) {
          toast.success("You're all caught up — no questions due today.");
          router.push("/");
          return;
        }
        setQuestions(body.questions);
        startedAt.current = Date.now();
      } catch {
        if (!cancelled) {
          toast.error("Failed to load review queue");
          router.push("/");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [router]);

  const handleComplete = async (sessionAnswers: SessionAnswer[]) => {
    finishedAt.current = Date.now();
    setCompleted(true);
    try {
      const res = await fetch("/api/review/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answers: sessionAnswers }),
      });
      if (!res.ok) throw new Error();
      const body = (await res.json()) as CrossSetReviewResult;
      setResult(body);
    } catch {
      toast.error("Failed to record review — your answers may not be saved.");
      // Synthesize a minimal result so the score screen still renders.
      setResult({
        totalScore: 0,
        totalCorrect: sessionAnswers.filter((a) => a.isCorrect).length,
        totalAnswers: sessionAnswers.length,
        perSet: [],
        answers: [],
      });
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="pt-14">
        <div className="max-w-5xl mx-auto px-6 py-10">
          {loading && (
            <div className="flex items-center justify-center py-32">
              <div className="w-8 h-8 rounded-full border-2 border-primary border-t-transparent animate-spin" />
            </div>
          )}

          {!loading && completed && result && (
            <>
              <div className="mb-8">
                <h1 className="text-3xl font-bold tracking-tight text-foreground">
                  Daily Review — Results
                </h1>
                <p className="text-muted-foreground text-sm mt-1">
                  {result.totalAnswers} card{result.totalAnswers === 1 ? "" : "s"}{" "}
                  reviewed across {result.perSet.length} set
                  {result.perSet.length === 1 ? "" : "s"}.
                </p>
              </div>
              <ScoreScreen
                studySetId=""
                mode="flashcard"
                questions={questions}
                answers={
                  result.answers.length > 0
                    ? result.answers.map((a) => ({
                        questionId: a.questionId,
                        userAnswer: a.userAnswer,
                        isCorrect: a.isCorrect,
                        score: a.score,
                        feedback: a.feedback,
                        timeSpent: a.timeSpent,
                        criteria: a.criteria,
                      }))
                    : []
                }
                score={result.totalScore}
                durationMs={(finishedAt.current || Date.now()) - startedAt.current}
                perSet={result.perSet}
              />
            </>
          )}

          {!loading && !completed && questions.length > 0 && (
            <>
              <div className="mb-6">
                <h1 className="text-3xl font-bold tracking-tight text-foreground">
                  Daily Review
                </h1>
                <p className="text-muted-foreground text-sm mt-1">
                  Drilling {questions.length} card
                  {questions.length === 1 ? "" : "s"} due across your library.
                </p>
              </div>
              <FlashcardSession
                questions={questions}
                onComplete={handleComplete}
              />
            </>
          )}
        </div>
      </main>
    </div>
  );
}
