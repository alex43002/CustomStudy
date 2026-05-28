import type { ComponentType } from "react";
import type { SessionType } from "@/types";
import type { StudyModeProps } from "./types";
import { FlashcardSession } from "./flashcard/FlashcardSession";
import { QuizSession } from "./quiz/QuizSession";
import { TestSession } from "./test/TestSession";
import { AdaptiveSession } from "./adaptive/AdaptiveSession";

/**
 * Maps a study mode to its component. Adding a new mode means adding one entry
 * here and one SessionType — no changes to the session page (Open/Closed).
 */
export const MODE_COMPONENTS: Record<SessionType, ComponentType<StudyModeProps>> = {
  flashcard: FlashcardSession,
  mcq: QuizSession,
  freeResponse: TestSession,
  adaptive: AdaptiveSession,
};
