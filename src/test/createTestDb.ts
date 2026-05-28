import Database from "better-sqlite3";
import { applySchema } from "@/lib/db/schema";

/**
 * Creates an isolated in-memory SQLite database with the full schema applied.
 * Each test gets its own — no shared state, no disk I/O.
 */
export function createTestDb(): Database.Database {
  const db = new Database(":memory:");
  db.pragma("foreign_keys = ON");
  applySchema(db);
  return db;
}
