import { NextRequest, NextResponse } from "next/server";
import { container } from "@/lib/container";
import { describeError, logger } from "@/lib/logger";
import type { LogLevel } from "@/lib/repositories/interfaces";

const ALLOWED_LEVELS: ReadonlySet<LogLevel> = new Set<LogLevel>([
  "debug",
  "info",
  "warn",
  "error",
  "raw",
]);

function parseLevel(raw: string | null): LogLevel | undefined {
  if (!raw) return undefined;
  return ALLOWED_LEVELS.has(raw as LogLevel) ? (raw as LogLevel) : undefined;
}

function parseInt0(raw: string | null, fallback: number, max: number): number {
  if (!raw) return fallback;
  const n = Number.parseInt(raw, 10);
  if (!Number.isFinite(n) || n < 0) return fallback;
  return Math.min(n, max);
}

/**
 * Filtered, paginated log query. Backs the /logs viewer.
 * Not log-instrumented (would self-pollute the viewer).
 */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const date = searchParams.get("date") ?? undefined;
    const level = parseLevel(searchParams.get("level"));
    const scope = searchParams.get("scope") ?? undefined;
    const q = searchParams.get("q") ?? undefined;
    const limit = parseInt0(searchParams.get("limit"), 100, 1000);
    const offset = parseInt0(searchParams.get("offset"), 0, 1_000_000);

    const result = container.logReaderService.query({
      level,
      scope: scope && scope.length > 0 ? scope : undefined,
      q: q && q.length > 0 ? q : undefined,
      date: date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : undefined,
      limit,
      offset,
    });
    return NextResponse.json(result);
  } catch (err) {
    logger.error("api/logs/entries", "GET failed", describeError(err));
    return NextResponse.json(
      { error: "Failed to query logs" },
      { status: 500 }
    );
  }
}
