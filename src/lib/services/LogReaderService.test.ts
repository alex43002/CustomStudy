import { describe, it, expect, beforeEach } from "vitest";
import type Database from "better-sqlite3";
import { createTestDb } from "@/test/createTestDb";
import { SqliteLogRepository } from "@/lib/repositories/SqliteLogRepository";
import { LogReaderService } from "./LogReaderService";
import type { InsertLogEntry } from "@/lib/repositories/interfaces";
import { startOfTodayInZone } from "@/lib/utils";

const DAY_MS = 24 * 60 * 60 * 1000;

/** Start of "today" in the app's display zone (EST/EDT) — the same anchor
 *  the service uses for `getRecent` / `getTodayCounts`. */
function startOfToday(): number {
  return startOfTodayInZone();
}

function insertAt(
  repo: SqliteLogRepository,
  ts: number,
  overrides: Partial<InsertLogEntry> = {}
): void {
  repo.insert({
    ts,
    level: "info",
    scope: "test",
    message: "msg",
    fields: null,
    stack: null,
    ...overrides,
  });
}

describe("LogReaderService", () => {
  let db: Database.Database;
  let service: LogReaderService;
  let repo: SqliteLogRepository;

  beforeEach(() => {
    db = createTestDb();
    repo = new SqliteLogRepository(db);
    service = new LogReaderService(repo);
  });

  it("getRecent returns today's most recent entries newest-first", () => {
    const t = startOfToday() + 1000;
    insertAt(repo, t, { message: "first" });
    insertAt(repo, t + 1000, { message: "second" });
    insertAt(repo, t + 2000, { message: "third" });
    const recent = service.getRecent(2);
    expect(recent.map((e) => e.message)).toEqual(["third", "second"]);
  });

  it("getRecent ignores entries from prior days", () => {
    insertAt(repo, startOfToday() - DAY_MS, { message: "yesterday" });
    insertAt(repo, startOfToday() + 1000, { message: "today" });
    const recent = service.getRecent(5);
    expect(recent.map((e) => e.message)).toEqual(["today"]);
  });

  it("getTodayCounts returns per-level counts for today", () => {
    const t = startOfToday() + 100;
    insertAt(repo, t, { level: "info" });
    insertAt(repo, t + 1, { level: "info" });
    insertAt(repo, t + 2, { level: "error" });
    insertAt(repo, t + 3, { level: "warn" });
    // Older — should not be counted
    insertAt(repo, startOfToday() - DAY_MS, { level: "error" });

    const counts = service.getTodayCounts();
    expect(counts.total).toBe(4);
    expect(counts.info).toBe(2);
    expect(counts.error).toBe(1);
    expect(counts.warn).toBe(1);
    expect(counts.debug).toBe(0);
  });

  it("query date arg becomes a single-day window", () => {
    const may26 = Date.UTC(2026, 4, 26, 14);
    const may27 = Date.UTC(2026, 4, 27, 14);
    insertAt(repo, may26, { message: "on 26" });
    insertAt(repo, may27, { message: "on 27" });
    const got = service.query({ date: "2026-05-26", limit: 10, offset: 0 });
    expect(got.entries.map((e) => e.message)).toEqual(["on 26"]);
  });

  it("query bucketing is EST/EDT, not UTC, near the midnight boundary", () => {
    // 2026-05-27 03:30 UTC = 2026-05-26 23:30 EDT — belongs to May 26 EDT.
    const lateMay26EDT = Date.parse("2026-05-27T03:30:00.000Z");
    // 2026-05-26 03:30 UTC = 2026-05-25 23:30 EDT — belongs to May 25 EDT.
    const lateMay25EDT = Date.parse("2026-05-26T03:30:00.000Z");
    insertAt(repo, lateMay26EDT, { message: "late on 26 EDT" });
    insertAt(repo, lateMay25EDT, { message: "late on 25 EDT" });

    const got = service.query({ date: "2026-05-26", limit: 10, offset: 0 });
    expect(got.entries.map((e) => e.message)).toEqual(["late on 26 EDT"]);
  });

  it("purgeOlderThan(7) removes only rows older than 7 days", () => {
    const now = Date.now();
    insertAt(repo, now - 10 * DAY_MS);
    insertAt(repo, now - 1 * DAY_MS);
    expect(service.purgeOlderThan(7)).toBe(1);
    expect(repo.query({ limit: 10, offset: 0 }).total).toBe(1);
  });

  it("purgeAll clears the table", () => {
    insertAt(repo, Date.now());
    insertAt(repo, Date.now());
    expect(service.purgeAll()).toBe(2);
    expect(repo.query({ limit: 10, offset: 0 }).total).toBe(0);
  });

  it("listDates delegates to the repository", () => {
    insertAt(repo, Date.UTC(2026, 4, 26, 12));
    insertAt(repo, Date.UTC(2026, 4, 25, 12));
    const dates = service.listDates();
    expect(dates.map((d) => d.date)).toEqual(["2026-05-26", "2026-05-25"]);
  });
});
