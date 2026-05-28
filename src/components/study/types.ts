import type { Question, SessionAnswer } from "@/types";

/**
 * Unified contract for every study mode component. All four modes are
 * substitutable — they take questions and report a uniform SessionAnswer[]
 * on completion (Liskov-substitutable behind the mode registry).
 */
export interface StudyModeProps {
  questions: Question[];
  onComplete: (answers: SessionAnswer[]) => void;
}
