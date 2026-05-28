import type Database from "better-sqlite3";
import type { Question, QuestionType } from "@/types";
import type { SM2Result } from "@/lib/sm2";
import type {
  IQuestionRepository,
  CreateQuestionData,
  UpdateQuestionData,
} from "./interfaces";

interface RawQuestion {
  id: string;
  study_set_id: string;
  topic_id: string | null;
  type: QuestionType;
  front: string;
  back: string;
  options: string;
  difficulty: 1 | 2 | 3 | 4 | 5;
  ease_factor: number;
  interval: number;
  repetitions: number;
  next_review: number;
  starred: number;
  hidden: number;
  topic_name?: string | null;
  study_set_name?: string | null;
}

function toQuestion(row: RawQuestion): Question {
  return {
    id: row.id,
    studySetId: row.study_set_id,
    studySetName: row.study_set_name ?? undefined,
    topicId: row.topic_id,
    topicName: row.topic_name ?? undefined,
    type: row.type,
    front: row.front,
    back: row.back,
    options: JSON.parse(row.options) as string[],
    difficulty: row.difficulty,
    easeFactor: row.ease_factor,
    interval: row.interval,
    repetitions: row.repetitions,
    nextReview: row.next_review,
    starred: row.starred === 1,
    hidden: row.hidden === 1,
  };
}

export class SqliteQuestionRepository implements IQuestionRepository {
  constructor(private readonly db: Database.Database) {}

  getForSet(studySetId: string, type?: QuestionType): Question[] {
    const db = this.db;
    const query = type
      ? `SELECT * FROM questions WHERE study_set_id = ? AND type = ? AND hidden = 0 ORDER BY RANDOM()`
      : `SELECT * FROM questions WHERE study_set_id = ? AND hidden = 0 ORDER BY RANDOM()`;
    const params = type ? [studySetId, type] : [studySetId];
    return (db.prepare(query).all(...params) as RawQuestion[]).map(toQuestion);
  }

  getAdaptiveQueue(studySetId: string, limit: number): Question[] {
    const now = Date.now();
    return (
      this.db
        .prepare(
          `SELECT * FROM questions
           WHERE study_set_id = ? AND hidden = 0 AND (next_review <= ? OR next_review = 0)
           ORDER BY next_review ASC
           LIMIT ?`
        )
        .all(studySetId, now, limit) as RawQuestion[]
    ).map(toQuestion);
  }

  getDueAcrossSets(asOfMs: number, limit: number): Question[] {
    return (
      this.db
        .prepare(
          `SELECT q.*, t.name AS topic_name, s.name AS study_set_name
             FROM questions q
             LEFT JOIN topics t ON t.id = q.topic_id
             JOIN study_sets s ON s.id = q.study_set_id
            WHERE q.hidden = 0 AND (q.next_review <= ? OR q.next_review = 0)
            ORDER BY (CASE WHEN q.next_review = 0 THEN 1 ELSE 0 END),
                     q.next_review ASC,
                     q.id ASC
            LIMIT ?`
        )
        .all(asOfMs, limit) as RawQuestion[]
    ).map(toQuestion);
  }

  countDueAcrossSets(asOfMs: number): { total: number; setCount: number } {
    const row = this.db
      .prepare(
        `SELECT COUNT(*) AS total, COUNT(DISTINCT study_set_id) AS setCount
           FROM questions
          WHERE hidden = 0 AND (next_review <= ? OR next_review = 0)`
      )
      .get(asOfMs) as { total: number; setCount: number };
    return { total: row.total, setCount: row.setCount };
  }

  getAllForSet(studySetId: string): Question[] {
    return (
      this.db
        .prepare(
          `SELECT q.*, t.name AS topic_name
           FROM questions q
           LEFT JOIN topics t ON t.id = q.topic_id
           WHERE q.study_set_id = ?
           ORDER BY q.type, q.difficulty`
        )
        .all(studySetId) as RawQuestion[]
    ).map(toQuestion);
  }

  getById(id: string): Question | null {
    const row = this.db
      .prepare(`SELECT * FROM questions WHERE id = ?`)
      .get(id) as RawQuestion | undefined;
    return row ? toQuestion(row) : null;
  }

  create(data: CreateQuestionData): void {
    this.db
      .prepare(
        `INSERT INTO questions
           (id, study_set_id, topic_id, type, front, back, options, difficulty)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        data.id,
        data.studySetId,
        data.topicId,
        data.type,
        data.front,
        data.back,
        JSON.stringify(data.options),
        data.difficulty
      );
  }

  updateSM2(questionId: string, result: SM2Result): void {
    this.db
      .prepare(
        `UPDATE questions
         SET ease_factor = ?, interval = ?, repetitions = ?, next_review = ?
         WHERE id = ?`
      )
      .run(
        result.easeFactor,
        result.interval,
        result.repetitions,
        result.nextReview,
        questionId
      );
  }

  update(id: string, data: UpdateQuestionData): void {
    const fields: string[] = [];
    const values: unknown[] = [];

    if (data.front !== undefined) {
      fields.push("front = ?");
      values.push(data.front);
    }
    if (data.back !== undefined) {
      fields.push("back = ?");
      values.push(data.back);
    }
    if (data.options !== undefined) {
      fields.push("options = ?");
      values.push(JSON.stringify(data.options));
    }
    if (data.difficulty !== undefined) {
      fields.push("difficulty = ?");
      values.push(data.difficulty);
    }
    if (fields.length === 0) return;

    values.push(id);
    this.db
      .prepare(`UPDATE questions SET ${fields.join(", ")} WHERE id = ?`)
      .run(...values);
  }

  setStarred(id: string, starred: boolean): void {
    this.db
      .prepare(`UPDATE questions SET starred = ? WHERE id = ?`)
      .run(starred ? 1 : 0, id);
  }

  setHidden(id: string, hidden: boolean): void {
    this.db
      .prepare(`UPDATE questions SET hidden = ? WHERE id = ?`)
      .run(hidden ? 1 : 0, id);
  }

  delete(id: string): void {
    this.db.prepare(`DELETE FROM questions WHERE id = ?`).run(id);
  }

  getCountsByType(studySetId: string): {
    flashcard: number;
    mcq: number;
    freeResponse: number;
  } {
    const rows = this.db
      .prepare(
        `SELECT type, COUNT(*) AS cnt FROM questions
         WHERE study_set_id = ? AND hidden = 0 GROUP BY type`
      )
      .all(studySetId) as { type: QuestionType; cnt: number }[];

    const counts = { flashcard: 0, mcq: 0, freeResponse: 0 };
    for (const row of rows) {
      counts[row.type] = row.cnt;
    }
    return counts;
  }

  getExplanation(id: string): string | null {
    const row = this.db
      .prepare(`SELECT explanation FROM questions WHERE id = ?`)
      .get(id) as { explanation: string | null } | undefined;
    return row?.explanation ?? null;
  }

  setExplanation(id: string, text: string): void {
    this.db
      .prepare(`UPDATE questions SET explanation = ? WHERE id = ?`)
      .run(text, id);
  }
}
