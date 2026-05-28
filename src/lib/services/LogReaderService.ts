import type {
  ILogRepository,
  LogEntry,
  LogLevel,
  LogQuery,
  LogQueryResult,
} from "@/lib/repositories/interfaces";
import { dayKeyToWindow, formatDayKey } from "@/lib/utils";

const DAY_MS = 24 * 60 * 60 * 1000;

export interface TodayCounts {
  total: number;
  debug: number;
  info: number;
  warn: number;
  error: number;
  raw: number;
}

/**
 * Read-only service over the log store — the boundary the API routes call.
 * The repository owns SQL; the service owns time-window math + the convenience
 * shapes the home card and viewer want.
 */
export class LogReaderService {
  constructor(private readonly logs: ILogRepository) {}

  /** Today's N most recent entries — for the home-page card. EST day. */
  getRecent(limit: number = 5): LogEntry[] {
    const { start, end } = dayKeyToWindow(formatDayKey(Date.now()));
    return this.logs.query({
      fromTs: start,
      toTs: end,
      limit,
      offset: 0,
    }).entries;
  }

  /** Counts per level for today (EST day), for the home-page header pills. */
  getTodayCounts(): TodayCounts {
    const { start, end } = dayKeyToWindow(formatDayKey(Date.now()));
    const { levelCounts, total } = this.logs.query({
      fromTs: start,
      toTs: end,
      limit: 0,
      offset: 0,
    });
    return { total, ...levelCounts };
  }

  /** Per-day row counts, bucketed by EST/EDT day (DST-correct). */
  listDates(): { date: string; count: number }[] {
    return this.logs.listDates(formatDayKey);
  }

  /**
   * Runs a viewer query. When `date` is provided it becomes a single-day
   * `[fromTs, toTs)` window in {@link APP_TIME_ZONE}; any explicit
   * `fromTs`/`toTs` overrides.
   */
  query(args: Omit<LogQuery, "fromTs" | "toTs"> & { date?: string }): LogQueryResult {
    const { date, ...rest } = args;
    let fromTs: number | undefined;
    let toTs: number | undefined;
    if (date) {
      const { start, end } = dayKeyToWindow(date);
      fromTs = start;
      toTs = end;
    }
    return this.logs.query({ ...rest, fromTs, toTs });
  }

  /** Deletes log rows older than `daysAgo` days; returns rows deleted. */
  purgeOlderThan(daysAgo: number): number {
    const cutoff = Date.now() - daysAgo * DAY_MS;
    return this.logs.deleteOlderThan(cutoff);
  }

  /** Deletes every log row; returns rows deleted. */
  purgeAll(): number {
    return this.logs.deleteAll();
  }

  /** Convenience set used by the level-filter chip strip. */
  static readonly ALL_LEVELS: LogLevel[] = [
    "error",
    "warn",
    "info",
    "debug",
    "raw",
  ];
}
