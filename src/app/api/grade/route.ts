import { NextRequest, NextResponse } from "next/server";
import { container } from "@/lib/container";
import { logger, describeError } from "@/lib/logger";
import type { AIUsage } from "@/lib/pricing";
import type { GradeRequest } from "@/types";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { answers: GradeRequest[] };

    if (!Array.isArray(body.answers) || body.answers.length === 0) {
      return NextResponse.json(
        { error: "answers array is required" },
        { status: 400 }
      );
    }

    logger.info("api/grade", "request received", {
      answerCount: body.answers.length,
    });

    const usageRef: { current: AIUsage | null } = { current: null };
    const grades = await container.gradingService.grade(body.answers, {
      onUsage: (u) => {
        usageRef.current = u;
      },
    });

    logger.info("api/grade", "request succeeded", {
      graded: grades.length,
      costUsd: usageRef.current?.costUsd ?? null,
    });
    return NextResponse.json({ grades, cost: usageRef.current });
  } catch (err) {
    logger.error("api/grade", "request failed", describeError(err));
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Grading failed" },
      { status: 500 }
    );
  }
}
