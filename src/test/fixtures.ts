import type Database from "better-sqlite3";
import type { QuestionType, SessionType } from "@/types";

/** Direct-SQL seed helpers for repository and service tests. */

export function seedStudySet(
  db: Database.Database,
  id = "set1",
  name = "Test Set"
): string {
  const now = Date.now();
  db.prepare(
    `INSERT INTO study_sets (id, name, description, source_text, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(id, name, "A test set", "source text", now, now);
  return id;
}

export function seedTopic(
  db: Database.Database,
  opts: { id: string; studySetId: string; name: string; proficiency?: number }
): string {
  db.prepare(
    `INSERT INTO topics (id, study_set_id, name, proficiency) VALUES (?, ?, ?, ?)`
  ).run(opts.id, opts.studySetId, opts.name, opts.proficiency ?? 0);
  return opts.id;
}

export function seedQuestion(
  db: Database.Database,
  opts: {
    id: string;
    studySetId: string;
    topicId?: string | null;
    type?: QuestionType;
    front?: string;
    back?: string;
    options?: string[];
    difficulty?: number;
    nextReview?: number;
    hidden?: number;
    starred?: number;
  }
): string {
  db.prepare(
    `INSERT INTO questions
       (id, study_set_id, topic_id, type, front, back, options, difficulty, next_review, hidden, starred)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    opts.id,
    opts.studySetId,
    opts.topicId ?? null,
    opts.type ?? "flashcard",
    opts.front ?? "Question?",
    opts.back ?? "Answer.",
    JSON.stringify(opts.options ?? []),
    opts.difficulty ?? 3,
    opts.nextReview ?? 0,
    opts.hidden ?? 0,
    opts.starred ?? 0
  );
  return opts.id;
}

export function seedSession(
  db: Database.Database,
  opts: {
    id: string;
    studySetId: string;
    type?: SessionType;
    questionCount?: number;
    score?: number | null;
    startedAt?: number;
    completedAt?: number | null;
  }
): string {
  db.prepare(
    `INSERT INTO study_sessions
       (id, study_set_id, type, question_count, score, started_at, completed_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(
    opts.id,
    opts.studySetId,
    opts.type ?? "mcq",
    opts.questionCount ?? 5,
    opts.score ?? null,
    opts.startedAt ?? Date.now(),
    opts.completedAt ?? null
  );
  return opts.id;
}

export function seedAnswer(
  db: Database.Database,
  opts: {
    id: string;
    sessionId: string;
    questionId: string;
    isCorrect?: number;
    score?: number | null;
  }
): string {
  db.prepare(
    `INSERT INTO answers
       (id, session_id, question_id, user_answer, is_correct, score, feedback, time_spent)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    opts.id,
    opts.sessionId,
    opts.questionId,
    "the answer",
    opts.isCorrect ?? 0,
    opts.score ?? null,
    null,
    1000
  );
  return opts.id;
}
