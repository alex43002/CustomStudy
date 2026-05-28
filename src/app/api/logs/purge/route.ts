import { NextRequest, NextResponse } from "next/server";
import { container } from "@/lib/container";
import { describeError, logger } from "@/lib/logger";

/**
 * Deletes log rows from the DB.
 *   { olderThanDays: number }    → delete entries older than N days
 *   { olderThanDays: 0 }         → delete every row
 *
 * On-disk log files are untouched — they're the archive copy.
 * The purge action itself is logged so the deletion is auditable.
 */
export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as {
      olderThanDays?: number;
    };

    const olderThanDays =
      typeof body.olderThanDays === "number" && body.olderThanDays >= 0
        ? Math.floor(body.olderThanDays)
        : null;

    if (olderThanDays === null) {
      return NextResponse.json(
        { error: "olderThanDays (>= 0) is required" },
        { status: 400 }
      );
    }

    const deleted =
      olderThanDays === 0
        ? container.logReaderService.purgeAll()
        : container.logReaderService.purgeOlderThan(olderThanDays);

    logger.info("api/logs/purge", "logs purged", { olderThanDays, deleted });
    return NextResponse.json({ deleted });
  } catch (err) {
    logger.error("api/logs/purge", "POST failed", describeError(err));
    return NextResponse.json({ error: "Failed to purge logs" }, { status: 500 });
  }
}
