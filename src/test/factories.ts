import type { Question } from "@/types";

/** Builds a Question object for component tests; override only what matters. */
export function makeQuestion(overrides: Partial<Question> = {}): Question {
  return {
    id: "q1",
    studySetId: "s1",
    topicId: null,
    type: "flashcard",
    front: "Question?",
    back: "Answer.",
    options: [],
    difficulty: 3,
    easeFactor: 2.5,
    interval: 0,
    repetitions: 0,
    nextReview: 0,
    starred: false,
    hidden: false,
    ...overrides,
  };
}
