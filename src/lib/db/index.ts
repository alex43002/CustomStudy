import Database from "better-sqlite3";
import path from "path";
import fs from "fs";
import { applySchema } from "./schema";

const DB_PATH =
  process.env.CUSTOMSTUDY_DB_PATH ??
  path.join(process.cwd(), "data", "customstudy.db");

declare global {
  // eslint-disable-next-line no-var
  var _customStudyDb: Database.Database | undefined;
}

function createDb(): Database.Database {
  const dir = path.dirname(DB_PATH);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const db = new Database(DB_PATH);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  applySchema(db);
  return db;
}

export function getDb(): Database.Database {
  if (process.env.NODE_ENV === "development") {
    if (!global._customStudyDb) {
      global._customStudyDb = createDb();
    }
    return global._customStudyDb;
  }
  return createDb();
}
