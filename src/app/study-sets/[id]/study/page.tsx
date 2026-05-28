"use client";

import { useParams, useSearchParams } from "next/navigation";
import { Navbar } from "@/components/layout/Navbar";
import { ScoreScreen } from "@/components/score/ScoreScreen";
import { MODE_COMPONENTS } from "@/components/study/registry";
import { useStudySession } from "@/hooks/useStudySession";
import type { SessionType } from "@/types";

export default function StudySessionPage() {
  const { id } = useParams<{ id: string }>();
  const searchParams = useSearchParams();

  const mode = (searchParams.get("mode") ?? "flashcard") as SessionType;
  const count = parseInt(searchParams.get("count") ?? "10", 10);

  const session = useStudySession(id, mode, count);
  const SessionComponent = MODE_COMPONENTS[mode];

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="pt-14">
        <div className="max-w-5xl mx-auto px-6 py-10">
          {session.loading && (
            <div className="flex items-center justify-center py-32">
              <div className="w-8 h-8 rounded-full border-2 border-primary border-t-transparent animate-spin" />
            </div>
          )}

          {!session.loading && session.completed && (
            <>
              <h1 className="text-2xl font-bold tracking-tight text-foreground mb-8">
                Results
              </h1>
              <ScoreScreen
                studySetId={id}
                mode={mode}
                questions={session.questions}
                answers={session.answers}
                score={session.score}
                durationMs={session.durationMs}
              />
            </>
          )}

          {!session.loading && !session.completed && SessionComponent && (
            <SessionComponent
              questions={session.questions}
              onComplete={session.onComplete}
            />
          )}
        </div>
      </main>
    </div>
  );
}
