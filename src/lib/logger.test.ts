import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import Database from "better-sqlite3";
import fs from "fs";
import path from "path";
import os from "os";

/**
 * Logger integration test: with `VITEST` temporarily unset and the log dir +
 * DB path pointed at a tmp location, verify that a log call lands in both
 * `logs/app-<today>.log` and the `logs` table — and that crossing midnight
 * (mocked) rolls over to a fresh file without losing the prior day.
 */
describe("logger — daily rotation + DB sink", () => {
  let originalVitest: string | undefined;
  let tmpDir: string;
  let dbPath: string;

  beforeEach(() => {
    originalVitest = process.env.VITEST;
    delete process.env.VITEST;

    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "customstudy-log-"));
    dbPath = path.join(tmpDir, "test.db");
    process.env.CUSTOMSTUDY_LOG_DIR = tmpDir;
    process.env.CUSTOMSTUDY_DB_PATH = dbPath;

    // Drop any cached dev-mode DB connection from a previous test.
    delete (globalThis as { _customStudyDb?: unknown })._customStudyDb;

    vi.resetModules();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    if (originalVitest !== undefined) {
      process.env.VITEST = originalVitest;
    }
    delete process.env.CUSTOMSTUDY_LOG_DIR;
    delete process.env.CUSTOMSTUDY_DB_PATH;
    delete (globalThis as { _customStudyDb?: unknown })._customStudyDb;
    try {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    } catch {
      // tmp dir gets cleaned by the OS; ignore Windows handle quirks
    }
  });

  it("writes to logs/app-<today>.log and inserts a row in the logs table", async () => {
    vi.setSystemTime(new Date("2026-05-26T12:00:00.000Z"));
    const { logger } = await import("./logger");

    logger.info("test", "hello world", { x: 1 });

    const file = path.join(tmpDir, "app-2026-05-26.log");
    expect(fs.existsSync(file)).toBe(true);
    const fileContent = fs.readFileSync(file, "utf8");
    expect(fileContent).toMatch(/INFO/);
    expect(fileContent).toMatch(/hello world/);

    const db = new Database(dbPath, { readonly: true });
    const rows = db
      .prepare("SELECT level, scope, message, fields FROM logs ORDER BY id")
      .all() as {
      level: string;
      scope: string;
      message: string;
      fields: string | null;
    }[];
    db.close();

    expect(rows).toHaveLength(1);
    expect(rows[0].level).toBe("info");
    expect(rows[0].scope).toBe("test");
    expect(rows[0].message).toBe("hello world");
    expect(rows[0].fields).not.toBeNull();
    expect(JSON.parse(rows[0].fields ?? "{}")).toEqual({ x: 1 });
  });

  it("rotates to a new file when the date changes", async () => {
    vi.setSystemTime(new Date("2026-05-26T23:59:59.000Z"));
    const { logger } = await import("./logger");
    logger.info("test", "late on 26");

    vi.setSystemTime(new Date("2026-05-27T00:00:01.000Z"));
    logger.info("test", "early on 27");

    const f26 = path.join(tmpDir, "app-2026-05-26.log");
    const f27 = path.join(tmpDir, "app-2026-05-27.log");
    expect(fs.existsSync(f26)).toBe(true);
    expect(fs.existsSync(f27)).toBe(true);

    const day26 = fs.readFileSync(f26, "utf8");
    const day27 = fs.readFileSync(f27, "utf8");
    expect(day26).toMatch(/late on 26/);
    expect(day26).not.toMatch(/early on 27/);
    expect(day27).toMatch(/early on 27/);
    expect(day27).not.toMatch(/late on 26/);

    const db = new Database(dbPath, { readonly: true });
    const rows = db
      .prepare("SELECT message FROM logs ORDER BY id")
      .all() as { message: string }[];
    db.close();
    expect(rows.map((r) => r.message)).toEqual(["late on 26", "early on 27"]);
  });

  it("getLogFilePath returns the dated path for the current day", async () => {
    vi.setSystemTime(new Date("2026-05-26T08:00:00.000Z"));
    const { getLogFilePath, getLogDir } = await import("./logger");
    expect(getLogDir()).toBe(tmpDir);
    expect(getLogFilePath()).toBe(path.join(tmpDir, "app-2026-05-26.log"));
  });

  it("stores stack traces and structured fields separately", async () => {
    vi.setSystemTime(new Date("2026-05-26T12:00:00.000Z"));
    const { logger } = await import("./logger");
    logger.error("test", "boom", {
      reason: "test",
      stack: "Error: boom\n  at line 1",
    });

    const db = new Database(dbPath, { readonly: true });
    const row = db
      .prepare("SELECT fields, stack FROM logs LIMIT 1")
      .get() as { fields: string | null; stack: string | null };
    db.close();

    expect(JSON.parse(row.fields ?? "{}")).toEqual({ reason: "test" });
    expect(row.stack).toMatch(/Error: boom/);
  });
});
