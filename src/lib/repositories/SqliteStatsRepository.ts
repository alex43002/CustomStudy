import type Database from "better-sqlite3";
import type { ScoreTrendPoint, TopicAccuracy, SessionType } from "@/types";
import type { IStatsRepository } from "./interfaces";

export class SqliteStatsRepository implements IStatsRepository {
  constructor(private readonly db: Database.Database) {}

  getScoreTrend(studySetId: string): ScoreTrendPoint[] {
    const rows = this.db
      .prepare(
        `SELECT id, type, score, completed_at
         FROM study_sessions
         WHERE study_set_id = ? AND completed_at IS NOT NULL AND score IS NOT NULL
         ORDER BY completed_at ASC`
      )
      .all(studySetId) as {
      id: string;
      type: SessionType;
      score: number;
      completed_at: number;
    }[];

    return rows.map((r) => ({
      sessionId: r.id,
      type: r.type,
      score: r.score,
      completedAt: r.completed_at,
    }));
  }

  getTopicAccuracy(studySetId: string): TopicAccuracy[] {
    const rows = this.db
      .prepare(
        `SELECT t.name AS name, t.proficiency AS proficiency,
                COUNT(q.id) AS question_count
         FROM topics t
         LEFT JOIN questions q ON q.topic_id = t.id
         WHERE t.study_set_id = ?
         GROUP BY t.id
         ORDER BY t.proficiency ASC`
      )
      .all(studySetId) as {
      name: string;
      proficiency: number;
      question_count: number;
    }[];

    return rows.map((r) => ({
      topicName: r.name,
      proficiency: r.proficiency,
      questionCount: r.question_count,
    }));
  }

  getCompletedSessionTimes(studySetId: string): number[] {
    const rows = this.db
      .prepare(
        `SELECT completed_at FROM study_sessions
         WHERE study_set_id = ? AND completed_at IS NOT NULL
         ORDER BY completed_at ASC`
      )
      .all(studySetId) as { completed_at: number }[];
    return rows.map((r) => r.completed_at);
  }

  getTotalQuestionsAnswered(studySetId: string): number {
    const row = this.db
      .prepare(
        `SELECT COUNT(*) AS cnt
         FROM answers a
         JOIN study_sessions ss ON ss.id = a.session_id
         WHERE ss.study_set_id = ?`
      )
      .get(studySetId) as { cnt: number };
    return row.cnt;
  }
}
