import { NextRequest, NextResponse } from "next/server";
import { container } from "@/lib/container";
import { logger, describeError } from "@/lib/logger";

const MAX_LIMIT = 100;
const DEFAULT_LIMIT = 20;

/**
 * Returns the cross-set "due today" review queue + summary counts.
 * GET ?limit=20 → { questions, total, setCount }.
 */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const rawLimit = Number(searchParams.get("limit") ?? DEFAULT_LIMIT);
    const limit =
      Number.isFinite(rawLimit) && rawLimit > 0
        ? Math.min(MAX_LIMIT, Math.floor(rawLimit))
        : DEFAULT_LIMIT;

    const summary = container.questionService.getDueSummary();
    const questions = container.questionService.getDueQueue(limit);
    return NextResponse.json({
      questions,
      total: summary.total,
      setCount: summary.setCount,
    });
  } catch (err) {
    logger.error("api/review/due", "GET failed", describeError(err));
    return NextResponse.json(
      { error: "Failed to load review queue" },
      { status: 500 }
    );
  }
}
