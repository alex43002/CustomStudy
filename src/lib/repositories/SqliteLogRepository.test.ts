import { describe, it, expect, beforeEach } from "vitest";
import type Database from "better-sqlite3";
import { createTestDb } from "@/test/createTestDb";
import { SqliteLogRepository } from "./SqliteLogRepository";
import type { InsertLogEntry, LogLevel } from "./interfaces";
import { formatDayKey } from "@/lib/utils";

/** Convenience UTC bucketer used by the legacy listDates assertions. */
const utcDayKey = (ts: number): string =>
  new Date(ts).toISOString().slice(0, 10);

const DAY_MS = 24 * 60 * 60 * 1000;

function entry(
  overrides: Partial<InsertLogEntry> = {}
): InsertLogEntry {
  return {
    ts: 1_700_000_000_000,
    level: "info",
    scope: "api/test",
    message: "hello",
    fields: null,
    stack: null,
    ...overrides,
  };
}

describe("SqliteLogRepository", () => {
  let db: Database.Database;
  let repo: SqliteLogRepository;

  beforeEach(() => {
    db = createTestDb();
    repo = new SqliteLogRepository(db);
  });

  it("inserts a row and reads it back via query", () => {
    repo.insert(entry({ message: "hi" }));
    const result = repo.query({ limit: 10, offset: 0 });
    expect(result.entries).toHaveLength(1);
    expect(result.entries[0].message).toBe("hi");
    expect(result.total).toBe(1);
  });

  it("returns entries newest-first by ts then id", () => {
    repo.insert(entry({ ts: 1000, message: "first" }));
    repo.insert(entry({ ts: 3000, message: "third" }));
    repo.insert(entry({ ts: 2000, message: "second" }));
    const { entries } = repo.query({ limit: 10, offset: 0 });
    expect(entries.map((e) => e.message)).toEqual(["third", "second", "first"]);
  });

  it("paginates with limit and offset", () => {
    for (let i = 0; i < 5; i++) {
      repo.insert(entry({ ts: 1000 + i, message: `m${i}` }));
    }
    const page1 = repo.query({ limit: 2, offset: 0 });
    expect(page1.entries.map((e) => e.message)).toEqual(["m4", "m3"]);
    expect(page1.total).toBe(5);
    const page2 = repo.query({ limit: 2, offset: 2 });
    expect(page2.entries.map((e) => e.message)).toEqual(["m2", "m1"]);
  });

  it("filters by level", () => {
    repo.insert(entry({ level: "info", message: "i" }));
    repo.insert(entry({ level: "error", message: "e" }));
    repo.insert(entry({ level: "warn", message: "w" }));
    const errs = repo.query({ level: "error", limit: 10, offset: 0 });
    expect(errs.entries.map((e) => e.message)).toEqual(["e"]);
    expect(errs.total).toBe(1);
  });

  it("filters by scope", () => {
    repo.insert(entry({ scope: "api/a", message: "a" }));
    repo.insert(entry({ scope: "api/b", message: "b" }));
    const a = repo.query({ scope: "api/a", limit: 10, offset: 0 });
    expect(a.entries.map((e) => e.message)).toEqual(["a"]);
  });

  it("filters by q case-insensitively over message and fields", () => {
    repo.insert(entry({ message: "Cleared the cache" }));
    repo.insert(entry({ message: "regular event", fields: { reason: "Cache miss" } }));
    repo.insert(entry({ message: "unrelated" }));
    const hits = repo.query({ q: "CACHE", limit: 10, offset: 0 });
    expect(hits.total).toBe(2);
  });

  it("round-trips fields JSON", () => {
    repo.insert(entry({ fields: { a: 1, nested: { b: "x" } } }));
    const got = repo.query({ limit: 10, offset: 0 }).entries[0];
    expect(got.fields).toEqual({ a: 1, nested: { b: "x" } });
  });

  it("returns levelCounts for the current date window, ignoring level/scope/q", () => {
    repo.insert(entry({ level: "info" }));
    repo.insert(entry({ level: "info" }));
    repo.insert(entry({ level: "error" }));
    repo.insert(entry({ level: "warn" }));
    const result = repo.query({ level: "info", limit: 10, offset: 0 });
    // entries reflect the level filter
    expect(result.total).toBe(2);
    // levelCounts reflect ALL rows so chips stay clickable
    expect(result.levelCounts.info).toBe(2);
    expect(result.levelCounts.error).toBe(1);
    expect(result.levelCounts.warn).toBe(1);
  });

  it("returns distinct scopes seen in the window", () => {
    repo.insert(entry({ scope: "api/a" }));
    repo.insert(entry({ scope: "api/a" }));
    repo.insert(entry({ scope: "api/b" }));
    const { scopes } = repo.query({ limit: 10, offset: 0 });
    expect(scopes).toEqual(["api/a", "api/b"]);
  });

  it("listDates buckets via the supplied dayFn and orders newest first", () => {
    const t = Date.UTC(2026, 4, 26, 12); // 2026-05-26 UTC noon
    repo.insert(entry({ ts: t }));
    repo.insert(entry({ ts: t + 1000 }));
    repo.insert(entry({ ts: t - DAY_MS })); // 2026-05-25 UTC noon
    const dates = repo.listDates(utcDayKey);
    expect(dates[0]).toEqual({ date: "2026-05-26", count: 2 });
    expect(dates[1]).toEqual({ date: "2026-05-25", count: 1 });
  });

  it("listDates with formatDayKey buckets by EST/EDT, not UTC", () => {
    // 2026-05-27 03:30 UTC = 2026-05-26 23:30 EDT — should land on the 26th.
    const lateOnTheTwentySixth = Date.parse("2026-05-27T03:30:00.000Z");
    // 2026-05-26 13:00 UTC = 09:00 EDT — same day on both calendars.
    const middayOnTheTwentySixth = Date.parse("2026-05-26T13:00:00.000Z");
    repo.insert(entry({ ts: lateOnTheTwentySixth }));
    repo.insert(entry({ ts: middayOnTheTwentySixth }));

    const dates = repo.listDates(formatDayKey);
    // Both rows land in 2026-05-26 by EST; UTC would have split them.
    expect(dates).toEqual([{ date: "2026-05-26", count: 2 }]);
  });

  it("deleteOlderThan removes only rows below the cutoff and returns the count", () => {
    const now = Date.now();
    repo.insert(entry({ ts: now - 10 * DAY_MS }));
    repo.insert(entry({ ts: now - 5 * DAY_MS }));
    repo.insert(entry({ ts: now }));
    const deleted = repo.deleteOlderThan(now - 7 * DAY_MS);
    expect(deleted).toBe(1);
    expect(repo.query({ limit: 10, offset: 0 }).total).toBe(2);
  });

  it("deleteAll clears every row and returns the count", () => {
    repo.insert(entry());
    repo.insert(entry());
    expect(repo.deleteAll()).toBe(2);
    expect(repo.query({ limit: 10, offset: 0 }).total).toBe(0);
  });

  it("normalizes malformed fields JSON to null on read", () => {
    db.prepare(
      `INSERT INTO logs (ts, level, scope, message, fields, stack) VALUES (?, ?, ?, ?, ?, ?)`
    ).run(1, "info", "x", "y", "{not json", null);
    const got = repo.query({ limit: 10, offset: 0 }).entries[0];
    expect(got.fields).toBeNull();
  });
});

describe("SqliteLogRepository — all log levels", () => {
  const allLevels: LogLevel[] = ["debug", "info", "warn", "error", "raw"];
  it.each(allLevels)("accepts level %s", (level) => {
    const db = createTestDb();
    const repo = new SqliteLogRepository(db);
    repo.insert(entry({ level }));
    expect(repo.query({ level, limit: 10, offset: 0 }).total).toBe(1);
  });
});
