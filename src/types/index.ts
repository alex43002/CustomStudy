export type QuestionType = "flashcard" | "mcq" | "freeResponse";
export type SessionType = "flashcard" | "mcq" | "freeResponse" | "adaptive";
export type Proficiency = "unknown" | "learning" | "familiar" | "mastered";

export interface StudySet {
  id: string;
  name: string;
  description: string;
  sourceText: string;
  isFavorite: boolean;
  tags: string[];
  createdAt: number;
  updatedAt: number;
}

export interface Topic {
  id: string;
  studySetId: string;
  name: string;
  proficiency: number; // 0.0–1.0
  subtopics: Subtopic[];
}

export interface Subtopic {
  id: string;
  topicId: string;
  name: string;
}

export interface Question {
  id: string;
  studySetId: string;
  studySetName?: string; // populated when queried across multiple sets
  topicId: string | null;
  topicName?: string;
  type: QuestionType;
  front: string;
  back: string;
  options: string[]; // 4 items for MCQ, empty otherwise
  difficulty: 1 | 2 | 3 | 4 | 5;
  // SM-2 fields
  easeFactor: number;
  interval: number; // days
  repetitions: number;
  nextReview: number; // Unix ms, 0 = new/due now
  // Question bank flags
  starred: boolean;
  hidden: boolean;
}

export interface StudySession {
  id: string;
  studySetId: string;
  type: SessionType;
  questionCount: number;
  score: number | null;
  startedAt: number;
  completedAt: number | null;
}

export interface Answer {
  id: string;
  sessionId: string;
  questionId: string;
  userAnswer: string;
  isCorrect: boolean;
  score: number | null; // 0–100, freeResponse only
  feedback: string | null;
  timeSpent: number; // ms
  criteria: CriterionScore[] | null; // per-criterion breakdown, freeResponse only
}

// AI generation types
export interface GenerationCounts {
  flashcard: number;
  mcq: number;
  freeResponse: number;
}

export interface GeneratedTopic {
  name: string;
  subtopics: string[];
}

export interface GeneratedQuestion {
  type: QuestionType;
  front: string;
  back: string;
  options: string[] | null;
  topicName: string;
  difficulty: 1 | 2 | 3 | 4 | 5;
}

export interface GenerationResult {
  topics: GeneratedTopic[];
  questions: GeneratedQuestion[];
  /**
   * True when the model could not produce the requested per-type counts of
   * unique, non-duplicate questions even after the retry loop in
   * `generateQuestions`. UI surfaces a warning so the user knows.
   */
  incomplete?: boolean;
}

// Grading types
export interface GradeRequest {
  questionIndex: number;
  question: string;
  modelAnswer: string;
  studentAnswer: string;
}

/** One rubric criterion's earned points for a graded free-response answer. */
export interface CriterionScore {
  name: string;
  points: number; // earned
  max: number; // maximum for this criterion
}

export interface GradeResult {
  questionIndex: number;
  score: number; // 0–100 — the sum of `criteria`
  isCorrect: boolean;
  feedback: string;
  criteria: CriterionScore[];
}

// Reading guide types — an AI-generated, plain-language explainer of a study set
export interface KeyTerm {
  term: string;
  definition: string;
}

export interface ReadingGuideSection {
  heading: string;
  summary: string; // one-sentence "what this section covers"
  explanation: string; // plain-language teaching; paragraphs separated by "\n\n"
  keyTerms: KeyTerm[];
  example: string; // a concrete example or analogy ("" if none)
}

export interface ReadingGuide {
  overview: string;
  sections: ReadingGuideSection[];
  keyTakeaways: string[];
  generatedAt: number; // Unix ms — stamped server-side
  sourceChars: number; // source_text length at generation — staleness check
}

// Session state (Zustand)
export interface SessionAnswer {
  questionId: string;
  userAnswer: string;
  isCorrect: boolean;
  score: number | null;
  feedback: string | null;
  timeSpent: number;
  /** Per-criterion breakdown — free-response answers only; null otherwise. */
  criteria: CriterionScore[] | null;
}

// Dashboard aggregates
export interface StudySetWithStats extends StudySet {
  questionCount: number;
  topicCount: number;
  avgProficiency: number; // 0.0–1.0
  sessionCount: number;
  lastStudiedAt: number | null;
  weakTopics: string[]; // topic names with proficiency < 0.4
}

// Progress history
export interface ScoreTrendPoint {
  sessionId: string;
  type: SessionType;
  score: number; // 0–100
  completedAt: number;
}

export interface TopicAccuracy {
  topicName: string;
  proficiency: number; // 0.0–1.0
  questionCount: number;
}

export interface ProgressStats {
  scoreTrend: ScoreTrendPoint[];
  topicAccuracy: TopicAccuracy[];
  currentStreak: number;
  bestStreak: number;
  totalSessions: number;
  totalQuestionsAnswered: number;
  averageScore: number; // 0–100
}
