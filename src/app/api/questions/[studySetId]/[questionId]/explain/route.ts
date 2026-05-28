import { NextRequest, NextResponse } from "next/server";
import { container } from "@/lib/container";
import { logger, describeError } from "@/lib/logger";
import type { AIUsage } from "@/lib/pricing";

/**
 * GET — returns the cached explanation (or null) without spending an AI call.
 * The viewer hits this first on click; if it gets `null` it opens the cost
 * dialog and then issues a POST.
 *
 * Path scoped by `studySetId` so the slug names match the sibling
 * `/api/questions/[studySetId]/[questionId]` routes — Next.js disallows
 * mixing slug names at the same depth. The studySetId isn't used in the
 * handler; `questionId` is the only identifier needed.
 */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ studySetId: string; questionId: string }> }
) {
  const { questionId } = await params;
  try {
    const explanation = container.explanationService.getCached(questionId);
    return NextResponse.json({
      explanation,
      cached: explanation !== null,
    });
  } catch (err) {
    logger.error("api/questions/explain", "GET failed", {
      questionId,
      ...describeError(err),
    });
    return NextResponse.json(
      { error: "Failed to load explanation" },
      { status: 500 }
    );
  }
}

/**
 * POST — generates a fresh explanation (always charges; the client is expected
 * to have confirmed via the cost dialog already) and persists it.
 *
 * Body: `{ studentAnswer?: string | null }` — optional context the AI uses to
 * address what the learner specifically missed.
 */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ studySetId: string; questionId: string }> }
) {
  const { questionId } = await params;
  try {
    const body = (await req.json().catch(() => ({}))) as {
      studentAnswer?: string | null;
    };

    logger.info("api/questions/explain", "explanation requested", {
      questionId,
    });

    const usageRef: { current: AIUsage | null } = { current: null };
    const { explanation } = await container.explanationService.generateAndSave(
      questionId,
      {
        studentAnswer: body.studentAnswer ?? null,
        onUsage: (u) => {
          usageRef.current = u;
        },
      }
    );

    logger.info("api/questions/explain", "explanation generated", {
      questionId,
      chars: explanation.length,
      costUsd: usageRef.current?.costUsd ?? null,
    });

    return NextResponse.json({
      explanation,
      cached: false,
      cost: usageRef.current,
    });
  } catch (err) {
    logger.error("api/questions/explain", "POST failed", {
      questionId,
      ...describeError(err),
    });
    const message = err instanceof Error ? err.message : "Explain failed";
    const status = /not found/i.test(message) ? 404 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
