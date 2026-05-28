"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import type { Question, SessionAnswer, SessionType } from "@/types";

export interface StudySessionState {
  loading: boolean;
  questions: Question[];
  completed: boolean;
  answers: SessionAnswer[];
  score: number;
  durationMs: number;
  onComplete: (answers: SessionAnswer[]) => void;
}

/**
 * Owns the full lifecycle of a study session: loads the question set, creates
 * the session record, scores and persists answers on completion. The session
 * page consumes this and only renders.
 */
export function useStudySession(
  studySetId: string,
  mode: SessionType,
  count: number
): StudySessionState {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [completed, setCompleted] = useState(false);
  const [answers, setAnswers] = useState<SessionAnswer[]>([]);
  const [score, setScore] = useState(0);
  const startedAt = useRef(Date.now());
  const finishedAt = useRef(0);

  useEffect(() => {
    let cancelled = false;

    async function init() {
      try {
        const [qRes, sRes] = await Promise.all([
          fetch(`/api/questions/${studySetId}?mode=${mode}&limit=${count}`),
          fetch("/api/sessions", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "create",
              studySetId,
              type: mode,
              questionCount: count,
            }),
          }),
        ]);

        const qs = (await qRes.json()) as Question[];
        const session = (await sRes.json()) as { id: string };

        if (cancelled) return;

        if (!Array.isArray(qs) || qs.length === 0) {
          toast.error("No questions available for this mode.");
          router.push(`/study-sets/${studySetId}`);
          return;
        }

        setQuestions(qs.slice(0, count));
        setSessionId(session.id);
        startedAt.current = Date.now();
      } catch {
        if (!cancelled) {
          toast.error("Failed to start session");
          router.push(`/study-sets/${studySetId}`);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    init();
    return () => {
      cancelled = true;
    };
  }, [studySetId, mode, count, router]);

  const onComplete = useCallback(
    async (sessionAnswers: SessionAnswer[]) => {
      const computedScore =
        sessionAnswers.length > 0
          ? Math.round(
              sessionAnswers.reduce(
                (sum, a) => sum + (a.score ?? (a.isCorrect ? 100 : 0)),
                0
              ) / sessionAnswers.length
            )
          : 0;

      finishedAt.current = Date.now();
      setScore(computedScore);
      setAnswers(sessionAnswers);
      setCompleted(true);

      if (sessionId) {
        try {
          await fetch("/api/sessions", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "complete",
              sessionId,
              answers: sessionAnswers,
            }),
          });
        } catch {
          // Non-critical — the score screen still renders.
        }
      }
    },
    [sessionId]
  );

  return {
    loading,
    questions,
    completed,
    answers,
    score,
    durationMs: (finishedAt.current || Date.now()) - startedAt.current,
    onComplete,
  };
}
