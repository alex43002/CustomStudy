import type {
  StudySet,
  StudySetWithStats,
  Topic,
  Question,
  QuestionType,
  StudySession,
  Answer,
  SessionType,
  ScoreTrendPoint,
  TopicAccuracy,
  CriterionScore,
} from "@/types";
import type { SM2Result } from "@/lib/sm2";

export interface CreateStudySetData {
  id: string;
  name: string;
  description: string;
  sourceText: string;
}

export interface CreateTopicData {
  id: string;
  studySetId: string;
  name: string;
  subtopics: { id: string; name: string }[];
}

export interface CreateQuestionData {
  id: string;
  studySetId: string;
  topicId: string | null;
  type: QuestionType;
  front: string;
  back: string;
  options: string[];
  difficulty: 1 | 2 | 3 | 4 | 5;
}

export interface UpdateQuestionData {
  front?: string;
  back?: string;
  options?: string[];
  difficulty?: 1 | 2 | 3 | 4 | 5;
}

export interface CreateSessionData {
  id: string;
  studySetId: string;
  type: SessionType;
  questionCount: number;
}

export interface PersistedAnswer {
  id: string;
  questionId: string;
  userAnswer: string;
  isCorrect: boolean;
  score: number | null;
  feedback: string | null;
  timeSpent: number;
  criteria: CriterionScore[] | null;
}

export interface IStudySetRepository {
  getAll(): StudySetWithStats[];
  getById(id: string): StudySet | null;
  getWithStats(id: string): StudySetWithStats | null;
  create(data: CreateStudySetData): StudySet;
  delete(id: string): void;
  touch(id: string): void;
  appendSourceText(id: string, text: string): void;
  /** Raw reading-guide JSON, or null if none has been generated. */
  getReadingGuide(id: string): string | null;
  /** Persists the reading-guide JSON. Does not bump updated_at. */
  setReadingGuide(id: string, json: string): void;
  /** Sets the favorite flag for a study set. Does not bump updated_at. */
  setFavorite(id: string, isFavorite: boolean): void;
  /** Replaces the tag list for a study set (in one transaction). */
  setTags(id: string, names: string[]): void;
  /** Every tag in use across all sets, with how many sets carry it. */
  listAllTags(): { name: string; count: number }[];
}

export interface ITopicRepository {
  getForSet(studySetId: string): Topic[];
  createWithSubtopics(data: CreateTopicData): void;
  getId(studySetId: string, name: string): string | null;
  updateProficiency(topicId: string): void;
}

export interface IQuestionRepository {
  /** Study-eligible questions (excludes hidden). */
  getForSet(studySetId: string, type?: QuestionType): Question[];
  /** SM-2 due queue (excludes hidden). */
  getAdaptiveQueue(studySetId: string, limit: number): Question[];
  /** Every question including hidden — for the question bank browser. */
  getAllForSet(studySetId: string): Question[];
  /** Cross-set "due today" review queue (excludes hidden); joins study set name. */
  getDueAcrossSets(asOfMs: number, limit: number): Question[];
  /** Count of due questions across all sets and the number of sets they span. */
  countDueAcrossSets(asOfMs: number): { total: number; setCount: number };
  getById(id: string): Question | null;
  create(data: CreateQuestionData): void;
  updateSM2(questionId: string, result: SM2Result): void;
  update(id: string, data: UpdateQuestionData): void;
  setStarred(id: string, starred: boolean): void;
  setHidden(id: string, hidden: boolean): void;
  delete(id: string): void;
  getCountsByType(studySetId: string): {
    flashcard: number;
    mcq: number;
    freeResponse: number;
  };
  /** Cached AI explanation text for one question, or null if none yet. */
  getExplanation(id: string): string | null;
  /** Persists a generated explanation; overwrites any previous value. */
  setExplanation(id: string, text: string): void;
}

export interface ISessionRepository {
  create(data: CreateSessionData): StudySession;
  complete(id: string, score: number, answers: PersistedAnswer[]): void;
  getById(id: string): StudySession | null;
  getAnswers(sessionId: string): Answer[];
  getRecent(studySetId: string, limit: number): StudySession[];
}

export interface IStatsRepository {
  getScoreTrend(studySetId: string): ScoreTrendPoint[];
  getTopicAccuracy(studySetId: string): TopicAccuracy[];
  getCompletedSessionTimes(studySetId: string): number[];
  getTotalQuestionsAnswered(studySetId: string): number;
}

// --- Logs ---------------------------------------------------------------

export type LogLevel = "debug" | "info" | "warn" | "error" | "raw";

export interface LogEntry {
  id: number;
  ts: number; // Unix ms
  level: LogLevel;
  scope: string;
  message: string;
  fields: Record<string, unknown> | null;
  stack: string | null;
}

export interface InsertLogEntry {
  ts: number;
  level: LogLevel;
  scope: string;
  message: string;
  fields: Record<string, unknown> | null;
  stack: string | null;
}

export interface LogQuery {
  level?: LogLevel;
  scope?: string;
  /** Case-insensitive substring matched against message + fields JSON. */
  q?: string;
  fromTs?: number;
  toTs?: number;
  limit: number;
  offset: number;
}

export interface LogQueryResult {
  /** Newest first. */
  entries: LogEntry[];
  /** Total matching the filters (before pagination). */
  total: number;
  /** Distinct scopes in the current date/level window — for the scope dropdown. */
  scopes: string[];
  /** Count per level within the same date window — for the level chips. */
  levelCounts: Record<LogLevel, number>;
}

export interface ILogRepository {
  insert(entry: InsertLogEntry): void;
  query(q: LogQuery): LogQueryResult;
  /**
   * YYYY-MM-DD desc with per-day row counts — for the date picker. The
   * caller supplies `dayFn(ts)` so the same data can be bucketed by UTC,
   * EST/EDT, or any other zone without changing the repo.
   */
  listDates(dayFn: (ts: number) => string): { date: string; count: number }[];
  /** Returns the number of rows deleted. */
  deleteOlderThan(tsMs: number): number;
  deleteAll(): number;
}
