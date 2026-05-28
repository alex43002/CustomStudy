import type Database from "better-sqlite3";
import type { Topic } from "@/types";
import type { ITopicRepository, CreateTopicData } from "./interfaces";

interface RawTopic {
  id: string;
  study_set_id: string;
  name: string;
  proficiency: number;
}

interface RawSubtopic {
  id: string;
  topic_id: string;
  name: string;
}

export class SqliteTopicRepository implements ITopicRepository {
  constructor(private readonly db: Database.Database) {}

  getForSet(studySetId: string): Topic[] {
    const db = this.db;
    const topicRows = db
      .prepare(`SELECT * FROM topics WHERE study_set_id = ? ORDER BY name`)
      .all(studySetId) as RawTopic[];

    return topicRows.map((t) => {
      const subtopicRows = db
        .prepare(`SELECT * FROM subtopics WHERE topic_id = ? ORDER BY name`)
        .all(t.id) as RawSubtopic[];
      return {
        id: t.id,
        studySetId: t.study_set_id,
        name: t.name,
        proficiency: t.proficiency,
        subtopics: subtopicRows.map((s) => ({
          id: s.id,
          topicId: s.topic_id,
          name: s.name,
        })),
      };
    });
  }

  createWithSubtopics(data: CreateTopicData): void {
    const db = this.db;
    db.prepare(
      `INSERT OR IGNORE INTO topics (id, study_set_id, name, proficiency) VALUES (?, ?, ?, 0.0)`
    ).run(data.id, data.studySetId, data.name);

    const insertSubtopic = db.prepare(
      `INSERT INTO subtopics (id, topic_id, name) VALUES (?, ?, ?)`
    );
    for (const s of data.subtopics) {
      insertSubtopic.run(s.id, data.id, s.name);
    }
  }

  getId(studySetId: string, name: string): string | null {
    const row = this.db
      .prepare(`SELECT id FROM topics WHERE study_set_id = ? AND name = ?`)
      .get(studySetId, name) as { id: string } | undefined;
    return row?.id ?? null;
  }

  updateProficiency(topicId: string): void {
    const db = this.db;
    const result = db
      .prepare(
        `SELECT COALESCE(AVG(CASE WHEN a.is_correct = 1 THEN 1.0 ELSE 0.0 END), 0) AS prof
         FROM answers a
         JOIN questions q ON q.id = a.question_id
         WHERE q.topic_id = ?`
      )
      .get(topicId) as { prof: number };

    db.prepare(`UPDATE topics SET proficiency = ? WHERE id = ?`).run(
      result.prof,
      topicId
    );
  }
}
