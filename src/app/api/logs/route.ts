import { NextResponse } from "next/server";
import { container } from "@/lib/container";
import { describeError, logger } from "@/lib/logger";

/**
 * Returns everything the home-page Recent Activity card needs in one round
 * trip: the list of dates with rows, today's per-level counts, and today's
 * most recent few entries.
 *
 * Deliberately not log-instrumented — this endpoint runs on every dashboard
 * render and would otherwise pollute the very log it's about to display.
 */
export async function GET() {
  try {
    const dates = container.logReaderService.listDates();
    const todayCounts = container.logReaderService.getTodayCounts();
    const recent = container.logReaderService.getRecent(5);
    return NextResponse.json({ dates, todayCounts, recent });
  } catch (err) {
    logger.error("api/logs", "GET failed", describeError(err));
    return NextResponse.json(
      { error: "Failed to load logs summary" },
      { status: 500 }
    );
  }
}
