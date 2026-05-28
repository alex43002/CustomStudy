import type Database from "better-sqlite3";
import type { StudySession, Answer, SessionType, CriterionScore } from "@/types";
import type {
  ISessionRepository,
  CreateSessionData,
  PersistedAnswer,
} from "./interfaces";

interface RawSession {
  id: string;
  study_set_id: string;
  type: SessionType;
  question_count: number;
  score: number | null;
  started_at: number;
  completed_at: number | null;
}

interface RawAnswer {
  id: string;
  session_id: string;
  question_id: string;
  user_answer: string;
  is_correct: number;
  score: number | null;
  feedback: string | null;
  time_spent: number;
  criteria: string | null;
}

function toSession(row: RawSession): StudySession {
  return {
    id: row.id,
    studySetId: row.study_set_id,
    type: row.type,
    questionCount: row.question_count,
    score: row.score,
    startedAt: row.started_at,
    completedAt: row.completed_at,
  };
}

function toAnswer(row: RawAnswer): Answer {
  let criteria: CriterionScore[] | null = null;
  if (row.criteria) {
    try {
      criteria = JSON.parse(row.criteria) as CriterionScore[];
    } catch {
      criteria = null;
    }
  }
  return {
    id: row.id,
    sessionId: row.session_id,
    questionId: row.question_id,
    userAnswer: row.user_answer,
    isCorrect: row.is_correct === 1,
    score: row.score,
    feedback: row.feedback,
    timeSpent: row.time_spent,
    criteria,
  };
}

export class SqliteSessionRepository implements ISessionRepository {
  constructor(private readonly db: Database.Database) {}

  create(data: CreateSessionData): StudySession {
    this.db
      .prepare(
        `INSERT INTO study_sessions (id, study_set_id, type, question_count, started_at)
         VALUES (?, ?, ?, ?, ?)`
      )
      .run(data.id, data.studySetId, data.type, data.questionCount, Date.now());
    return this.getById(data.id)!;
  }

  complete(id: string, score: number, answers: PersistedAnswer[]): void {
    const db = this.db;

    const persist = db.transaction(() => {
      db.prepare(
        `UPDATE study_sessions SET score = ?, completed_at = ? WHERE id = ?`
      ).run(score, Date.now(), id);

      const insertAnswer = db.prepare(
        `INSERT INTO answers (id, session_id, question_id, user_answer, is_correct, score, feedback, time_spent, criteria)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );
      for (const a of answers) {
        insertAnswer.run(
          a.id,
          id,
          a.questionId,
          a.userAnswer,
          a.isCorrect ? 1 : 0,
          a.score,
          a.feedback,
          a.timeSpent,
          a.criteria ? JSON.stringify(a.criteria) : null
        );
      }
    });

    persist();
  }

  getById(id: string): StudySession | null {
    const row = this.db
      .prepare(`SELECT * FROM study_sessions WHERE id = ?`)
      .get(id) as RawSession | undefined;
    return row ? toSession(row) : null;
  }

  getAnswers(sessionId: string): Answer[] {
    return (
      this.db
        .prepare(`SELECT * FROM answers WHERE session_id = ? ORDER BY rowid`)
        .all(sessionId) as RawAnswer[]
    ).map(toAnswer);
  }

  getRecent(studySetId: string, limit: number): StudySession[] {
    return (
      this.db
        .prepare(
          `SELECT * FROM study_sessions
           WHERE study_set_id = ? AND completed_at IS NOT NULL
           ORDER BY completed_at DESC LIMIT ?`
        )
        .all(studySetId, limit) as RawSession[]
    ).map(toSession);
  }
}
