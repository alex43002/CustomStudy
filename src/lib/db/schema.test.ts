import { describe, it, expect } from "vitest";
import Database from "better-sqlite3";
import { applySchema, runMigrations } from "./schema";

function tableNames(db: Database.Database): string[] {
  return (
    db
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table'")
      .all() as { name: string }[]
  ).map((r) => r.name);
}

function columnNames(db: Database.Database, table: string): string[] {
  return (
    db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[]
  ).map((c) => c.name);
}

describe("applySchema", () => {
  it("creates every application table", () => {
    const db = new Database(":memory:");
    applySchema(db);
    const tables = tableNames(db);
    for (const t of [
      "study_sets",
      "topics",
      "subtopics",
      "questions",
      "study_sessions",
      "answers",
      "logs",
    ]) {
      expect(tables).toContain(t);
    }
  });

  it("creates the logs table with the expected columns and indexes", () => {
    const db = new Database(":memory:");
    applySchema(db);
    expect(columnNames(db, "logs")).toEqual(
      expect.arrayContaining([
        "id",
        "ts",
        "level",
        "scope",
        "message",
        "fields",
        "stack",
      ])
    );
    const indexes = (
      db
        .prepare("SELECT name FROM sqlite_master WHERE type = 'index'")
        .all() as { name: string }[]
    ).map((r) => r.name);
    expect(indexes).toEqual(
      expect.arrayContaining([
        "idx_logs_ts",
        "idx_logs_level_ts",
        "idx_logs_scope_ts",
      ])
    );
  });

  it("creates the questions table with starred and hidden columns", () => {
    const db = new Database(":memory:");
    applySchema(db);
    const cols = columnNames(db, "questions");
    expect(cols).toContain("starred");
    expect(cols).toContain("hidden");
  });

  it("is safe to apply twice", () => {
    const db = new Database(":memory:");
    applySchema(db);
    expect(() => applySchema(db)).not.toThrow();
  });
});

describe("runMigrations", () => {
  it("adds starred and hidden to a pre-migration questions table", () => {
    const db = new Database(":memory:");
    db.exec(`CREATE TABLE questions (id TEXT PRIMARY KEY, front TEXT)`);

    expect(columnNames(db, "questions")).not.toContain("starred");
    runMigrations(db);

    const cols = columnNames(db, "questions");
    expect(cols).toContain("starred");
    expect(cols).toContain("hidden");
  });

  it("adds reading_guide to a pre-migration study_sets table", () => {
    const db = new Database(":memory:");
    db.exec(`CREATE TABLE study_sets (id TEXT PRIMARY KEY, name TEXT)`);

    expect(columnNames(db, "study_sets")).not.toContain("reading_guide");
    runMigrations(db);

    expect(columnNames(db, "study_sets")).toContain("reading_guide");
  });

  it("is idempotent", () => {
    const db = new Database(":memory:");
    applySchema(db);
    expect(() => {
      runMigrations(db);
      runMigrations(db);
    }).not.toThrow();
  });
});
