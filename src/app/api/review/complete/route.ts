import { NextRequest, NextResponse } from "next/server";
import { container } from "@/lib/container";
import { logger, describeError } from "@/lib/logger";
import type { SessionAnswer } from "@/types";

/**
 * Completes a cross-set daily review by splitting the answers into per-set
 * mini-sessions and applying SM-2 + proficiency to each. Returns a summary
 * with per-set scores so the score screen can render the breakdown.
 */
export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { answers?: SessionAnswer[] };
    if (!Array.isArray(body.answers)) {
      return NextResponse.json({ error: "answers required" }, { status: 400 });
    }

    const result = container.sessionService.completeCrossSetReview(
      body.answers
    );

    logger.info("api/review/complete", "cross-set review completed", {
      totalAnswers: result.totalAnswers,
      perSetCount: result.perSet.length,
      score: result.totalScore,
    });
    return NextResponse.json(result);
  } catch (err) {
    logger.error("api/review/complete", "POST failed", describeError(err));
    return NextResponse.json(
      { error: "Cross-set review completion failed" },
      { status: 500 }
    );
  }
}
