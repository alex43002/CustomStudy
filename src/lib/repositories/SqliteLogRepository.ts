import type Database from "better-sqlite3";
import type {
  ILogRepository,
  InsertLogEntry,
  LogEntry,
  LogLevel,
  LogQuery,
  LogQueryResult,
} from "./interfaces";

interface RawLogRow {
  id: number;
  ts: number;
  level: string;
  scope: string;
  message: string;
  fields: string | null;
  stack: string | null;
}

const ALL_LEVELS: LogLevel[] = ["debug", "info", "warn", "error", "raw"];

function parseFields(raw: string | null): Record<string, unknown> | null {
  if (raw === null || raw === "") return null;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
    return null;
  } catch {
    return null;
  }
}

function toEntry(row: RawLogRow): LogEntry {
  return {
    id: row.id,
    ts: row.ts,
    level: row.level as LogLevel,
    scope: row.scope,
    message: row.message,
    fields: parseFields(row.fields),
    stack: row.stack,
  };
}

/**
 * SQLite implementation of the log store. Inserts are sync (better-sqlite3,
 * microsecond-scale); reads use the `(ts)`, `(level, ts)`, `(scope, ts)`
 * indexes so filtered + paginated viewer queries stay millisecond-scale.
 */
export class SqliteLogRepository implements ILogRepository {
  constructor(private readonly db: Database.Database) {}

  insert(entry: InsertLogEntry): void {
    this.db
      .prepare(
        `INSERT INTO logs (ts, level, scope, message, fields, stack)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .run(
        entry.ts,
        entry.level,
        entry.scope,
        entry.message,
        entry.fields ? JSON.stringify(entry.fields) : null,
        entry.stack
      );
  }

  /**
   * Builds a WHERE clause from the optional filters. `q` is matched
   * case-insensitively against `message` and the raw `fields` JSON text.
   */
  private buildWhere(
    q: Pick<LogQuery, "level" | "scope" | "q" | "fromTs" | "toTs">
  ): { sql: string; params: unknown[] } {
    const clauses: string[] = [];
    const params: unknown[] = [];
    if (q.level) {
      clauses.push("level = ?");
      params.push(q.level);
    }
    if (q.scope) {
      clauses.push("scope = ?");
      params.push(q.scope);
    }
    if (typeof q.fromTs === "number") {
      clauses.push("ts >= ?");
      params.push(q.fromTs);
    }
    if (typeof q.toTs === "number") {
      clauses.push("ts < ?");
      params.push(q.toTs);
    }
    if (q.q && q.q.trim().length > 0) {
      clauses.push("(LOWER(message) LIKE ? OR LOWER(COALESCE(fields, '')) LIKE ?)");
      const needle = `%${q.q.trim().toLowerCase()}%`;
      params.push(needle, needle);
    }
    return {
      sql: clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "",
      params,
    };
  }

  query(q: LogQuery): LogQueryResult {
    const { sql: whereSql, params } = this.buildWhere(q);

    const entries = (
      this.db
        .prepare(
          `SELECT id, ts, level, scope, message, fields, stack
             FROM logs ${whereSql}
            ORDER BY ts DESC, id DESC
            LIMIT ? OFFSET ?`
        )
        .all(...params, q.limit, q.offset) as RawLogRow[]
    ).map(toEntry);

    const totalRow = this.db
      .prepare(`SELECT COUNT(*) AS c FROM logs ${whereSql}`)
      .get(...params) as { c: number };

    // levelCounts and scopes are scoped to the same date window but ignore
    // `level`, `scope`, and `q` so the chips/dropdown stay useful as the
    // user narrows the filters.
    const windowOnly = this.buildWhere({ fromTs: q.fromTs, toTs: q.toTs });
    const levelRows = this.db
      .prepare(
        `SELECT level, COUNT(*) AS c FROM logs ${windowOnly.sql} GROUP BY level`
      )
      .all(...windowOnly.params) as { level: string; c: number }[];
    const levelCounts: Record<LogLevel, number> = {
      debug: 0,
      info: 0,
      warn: 0,
      error: 0,
      raw: 0,
    };
    for (const row of levelRows) {
      if (ALL_LEVELS.includes(row.level as LogLevel)) {
        levelCounts[row.level as LogLevel] = row.c;
      }
    }

    const scopeRows = this.db
      .prepare(
        `SELECT DISTINCT scope FROM logs ${windowOnly.sql} ORDER BY scope ASC LIMIT 200`
      )
      .all(...windowOnly.params) as { scope: string }[];

    return {
      entries,
      total: totalRow.c,
      scopes: scopeRows.map((r) => r.scope),
      levelCounts,
    };
  }

  listDates(
    dayFn: (ts: number) => string
  ): { date: string; count: number }[] {
    // SQLite's `date(ts, 'unixepoch')` is UTC-only, and constant timezone
    // offsets break across DST. Bucket in JS using the supplied function so
    // the service can decide the calendar zone (UTC, EST, etc.).
    const rows = this.db
      .prepare(`SELECT ts FROM logs`)
      .all() as { ts: number }[];
    const counts = new Map<string, number>();
    for (const row of rows) {
      const key = dayFn(row.ts);
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return Array.from(counts, ([date, count]) => ({ date, count })).sort(
      (a, b) => b.date.localeCompare(a.date)
    );
  }

  deleteOlderThan(tsMs: number): number {
    const info = this.db
      .prepare(`DELETE FROM logs WHERE ts < ?`)
      .run(tsMs);
    return Number(info.changes);
  }

  deleteAll(): number {
    const info = this.db.prepare(`DELETE FROM logs`).run();
    return Number(info.changes);
  }
}
