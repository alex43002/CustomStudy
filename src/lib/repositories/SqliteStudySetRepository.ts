import type Database from "better-sqlite3";
import type { StudySet, StudySetWithStats } from "@/types";
import type { IStudySetRepository, CreateStudySetData } from "./interfaces";

interface RawStudySet {
  id: string;
  name: string;
  description: string;
  source_text: string;
  is_favorite: number;
  tags_json?: string | null; // populated by STATS_SELECT / getById join
  created_at: number;
  updated_at: number;
}

interface RawStatsRow extends RawStudySet {
  question_count: number;
  topic_count: number;
  avg_proficiency: number;
  session_count: number;
  last_studied_at: number | null;
}

const STATS_SELECT = `
  SELECT s.*,
    COALESCE(
      (SELECT '[' || GROUP_CONCAT('"' || REPLACE(name, '"', '\\"') || '"') || ']'
         FROM study_set_tags WHERE study_set_id = s.id),
      '[]'
    ) AS tags_json,
    (SELECT COUNT(*) FROM questions q WHERE q.study_set_id = s.id) AS question_count,
    (SELECT COUNT(*) FROM topics t WHERE t.study_set_id = s.id) AS topic_count,
    (SELECT COALESCE(AVG(t.proficiency), 0) FROM topics t WHERE t.study_set_id = s.id) AS avg_proficiency,
    (SELECT COUNT(*) FROM study_sessions ss WHERE ss.study_set_id = s.id AND ss.completed_at IS NOT NULL) AS session_count,
    (SELECT MAX(ss.completed_at) FROM study_sessions ss WHERE ss.study_set_id = s.id) AS last_studied_at
  FROM study_sets s`;

function parseTagsJson(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (Array.isArray(parsed)) {
      return parsed.filter((t): t is string => typeof t === "string");
    }
  } catch {
    // fall through
  }
  return [];
}

function toStudySet(row: RawStudySet): StudySet {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    sourceText: row.source_text,
    isFavorite: row.is_favorite === 1,
    tags: parseTagsJson(row.tags_json),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export class SqliteStudySetRepository implements IStudySetRepository {
  constructor(private readonly db: Database.Database) {}

  private weakTopics(studySetId: string): string[] {
    const rows = this.db
      .prepare(
        `SELECT name FROM topics WHERE study_set_id = ? AND proficiency < 0.4 ORDER BY proficiency ASC LIMIT 3`
      )
      .all(studySetId) as { name: string }[];
    return rows.map((t) => t.name);
  }

  private toStats(row: RawStatsRow): StudySetWithStats {
    return {
      ...toStudySet(row),
      questionCount: row.question_count,
      topicCount: row.topic_count,
      avgProficiency: row.avg_proficiency,
      sessionCount: row.session_count,
      lastStudiedAt: row.last_studied_at,
      weakTopics: this.weakTopics(row.id),
    };
  }

  getAll(): StudySetWithStats[] {
    const rows = this.db
      .prepare(`${STATS_SELECT} ORDER BY s.updated_at DESC`)
      .all() as RawStatsRow[];
    return rows.map((row) => this.toStats(row));
  }

  getById(id: string): StudySet | null {
    const row = this.db
      .prepare(
        `SELECT s.*,
                COALESCE(
                  (SELECT '[' || GROUP_CONCAT('"' || REPLACE(name, '"', '\\"') || '"') || ']'
                     FROM study_set_tags WHERE study_set_id = s.id),
                  '[]'
                ) AS tags_json
           FROM study_sets s
          WHERE s.id = ?`
      )
      .get(id) as RawStudySet | undefined;
    return row ? toStudySet(row) : null;
  }

  getWithStats(id: string): StudySetWithStats | null {
    const row = this.db
      .prepare(`${STATS_SELECT} WHERE s.id = ?`)
      .get(id) as RawStatsRow | undefined;
    return row ? this.toStats(row) : null;
  }

  create(data: CreateStudySetData): StudySet {
    const now = Date.now();
    this.db
      .prepare(
        `INSERT INTO study_sets (id, name, description, source_text, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .run(data.id, data.name, data.description, data.sourceText, now, now);
    return this.getById(data.id)!;
  }

  delete(id: string): void {
    this.db.prepare(`DELETE FROM study_sets WHERE id = ?`).run(id);
  }

  touch(id: string): void {
    this.db
      .prepare(`UPDATE study_sets SET updated_at = ? WHERE id = ?`)
      .run(Date.now(), id);
  }

  appendSourceText(id: string, text: string): void {
    this.db
      .prepare(
        `UPDATE study_sets
         SET source_text = source_text || char(10) || char(10) || ?, updated_at = ?
         WHERE id = ?`
      )
      .run(text, Date.now(), id);
  }

  getReadingGuide(id: string): string | null {
    const row = this.db
      .prepare(`SELECT reading_guide FROM study_sets WHERE id = ?`)
      .get(id) as { reading_guide: string | null } | undefined;
    return row?.reading_guide ?? null;
  }

  setReadingGuide(id: string, json: string): void {
    // Deliberately does not touch updated_at — that is the staleness reference.
    this.db
      .prepare(`UPDATE study_sets SET reading_guide = ? WHERE id = ?`)
      .run(json, id);
  }

  setFavorite(id: string, isFavorite: boolean): void {
    // Favorite is a quick-access flag, not "I edited the set" — don't touch updated_at.
    this.db
      .prepare(`UPDATE study_sets SET is_favorite = ? WHERE id = ?`)
      .run(isFavorite ? 1 : 0, id);
  }

  setTags(id: string, names: string[]): void {
    // Replaces the tag set in one transaction. Dedupes case-insensitively
    // and trims whitespace; empty tags are dropped.
    const cleaned = Array.from(
      new Map(
        names
          .map((n) => n.trim())
          .filter((n) => n.length > 0)
          .map((n) => [n.toLowerCase(), n])
      ).values()
    );
    const tx = this.db.transaction((tags: string[]) => {
      this.db
        .prepare(`DELETE FROM study_set_tags WHERE study_set_id = ?`)
        .run(id);
      const insert = this.db.prepare(
        `INSERT OR IGNORE INTO study_set_tags (study_set_id, name) VALUES (?, ?)`
      );
      for (const t of tags) insert.run(id, t);
    });
    tx(cleaned);
  }

  listAllTags(): { name: string; count: number }[] {
    return this.db
      .prepare(
        `SELECT name, COUNT(*) AS count
           FROM study_set_tags
          GROUP BY name
          ORDER BY count DESC, name ASC`
      )
      .all() as { name: string; count: number }[];
  }
}
