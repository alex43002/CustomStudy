import type Database from "better-sqlite3";

export function applySchema(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS study_sets (
      id            TEXT PRIMARY KEY,
      name          TEXT NOT NULL,
      description   TEXT NOT NULL DEFAULT '',
      source_text   TEXT NOT NULL,
      reading_guide TEXT,
      is_favorite   INTEGER NOT NULL DEFAULT 0,
      created_at    INTEGER NOT NULL,
      updated_at    INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS study_set_tags (
      study_set_id TEXT NOT NULL REFERENCES study_sets(id) ON DELETE CASCADE,
      name         TEXT NOT NULL,
      PRIMARY KEY (study_set_id, name)
    );
    CREATE INDEX IF NOT EXISTS idx_study_set_tags_name ON study_set_tags(name);

    CREATE TABLE IF NOT EXISTS topics (
      id           TEXT PRIMARY KEY,
      study_set_id TEXT NOT NULL REFERENCES study_sets(id) ON DELETE CASCADE,
      name         TEXT NOT NULL,
      proficiency  REAL NOT NULL DEFAULT 0.0,
      UNIQUE(study_set_id, name)
    );

    CREATE TABLE IF NOT EXISTS subtopics (
      id       TEXT PRIMARY KEY,
      topic_id TEXT NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
      name     TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS questions (
      id           TEXT PRIMARY KEY,
      study_set_id TEXT NOT NULL REFERENCES study_sets(id) ON DELETE CASCADE,
      topic_id     TEXT REFERENCES topics(id) ON DELETE SET NULL,
      type         TEXT NOT NULL CHECK(type IN ('flashcard','mcq','freeResponse')),
      front        TEXT NOT NULL,
      back         TEXT NOT NULL,
      options      TEXT NOT NULL DEFAULT '[]',
      difficulty   INTEGER NOT NULL DEFAULT 3 CHECK(difficulty BETWEEN 1 AND 5),
      ease_factor  REAL NOT NULL DEFAULT 2.5,
      interval     INTEGER NOT NULL DEFAULT 0,
      repetitions  INTEGER NOT NULL DEFAULT 0,
      next_review  INTEGER NOT NULL DEFAULT 0,
      starred      INTEGER NOT NULL DEFAULT 0,
      hidden       INTEGER NOT NULL DEFAULT 0,
      explanation  TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_questions_study_set   ON questions(study_set_id);
    CREATE INDEX IF NOT EXISTS idx_questions_next_review ON questions(next_review);
    CREATE INDEX IF NOT EXISTS idx_questions_topic       ON questions(topic_id);

    CREATE TABLE IF NOT EXISTS study_sessions (
      id             TEXT PRIMARY KEY,
      study_set_id   TEXT NOT NULL REFERENCES study_sets(id) ON DELETE CASCADE,
      type           TEXT NOT NULL CHECK(type IN ('flashcard','mcq','freeResponse','adaptive')),
      question_count INTEGER NOT NULL,
      score          REAL,
      started_at     INTEGER NOT NULL,
      completed_at   INTEGER
    );

    CREATE TABLE IF NOT EXISTS answers (
      id           TEXT PRIMARY KEY,
      session_id   TEXT NOT NULL REFERENCES study_sessions(id) ON DELETE CASCADE,
      question_id  TEXT NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
      user_answer  TEXT NOT NULL,
      is_correct   INTEGER NOT NULL DEFAULT 0,
      score        REAL,
      feedback     TEXT,
      time_spent   INTEGER NOT NULL DEFAULT 0,
      criteria     TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_answers_session  ON answers(session_id);
    CREATE INDEX IF NOT EXISTS idx_answers_question ON answers(question_id);

    CREATE TABLE IF NOT EXISTS logs (
      id      INTEGER PRIMARY KEY AUTOINCREMENT,
      ts      INTEGER NOT NULL,
      level   TEXT NOT NULL,
      scope   TEXT NOT NULL,
      message TEXT NOT NULL,
      fields  TEXT,
      stack   TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_logs_ts       ON logs(ts DESC);
    CREATE INDEX IF NOT EXISTS idx_logs_level_ts ON logs(level, ts DESC);
    CREATE INDEX IF NOT EXISTS idx_logs_scope_ts ON logs(scope, ts DESC);
  `);

  runMigrations(db);
}

/**
 * Idempotent column migrations for databases created before a column was added.
 * Safe to run on every startup — only adds columns that are missing.
 */
export function runMigrations(db: Database.Database): void {
  const ensureColumn = (
    table: string,
    column: string,
    definition: string
  ): void => {
    const columns = db
      .prepare(`PRAGMA table_info(${table})`)
      .all() as { name: string }[];
    if (columns.length === 0) return; // table doesn't exist — nothing to migrate
    if (!columns.some((c) => c.name === column)) {
      db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
    }
  };

  ensureColumn("questions", "starred", "INTEGER NOT NULL DEFAULT 0");
  ensureColumn("questions", "hidden", "INTEGER NOT NULL DEFAULT 0");
  ensureColumn("questions", "explanation", "TEXT");
  ensureColumn("answers", "criteria", "TEXT");
  ensureColumn("study_sets", "reading_guide", "TEXT");
  ensureColumn("study_sets", "is_favorite", "INTEGER NOT NULL DEFAULT 0");
}
