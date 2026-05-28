import { NextRequest, NextResponse } from "next/server";
import { container } from "@/lib/container";
import { DEFAULT_GENERATION_COUNTS } from "@/lib/ai/generate";
import { logger, describeError } from "@/lib/logger";
import type { AIUsage } from "@/lib/pricing";

const PER_TYPE_CAP = 30;
const TOTAL_CAP = 60;

function clamp(n: unknown, max: number): number {
  const v = typeof n === "number" && Number.isFinite(n) ? Math.floor(n) : 0;
  return Math.max(0, Math.min(max, v));
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      sourceText: string;
      counts?: { flashcard: number; mcq: number; freeResponse: number };
      excludeSetId?: string;
    };

    if (!body.sourceText?.trim()) {
      return NextResponse.json(
        { error: "sourceText is required" },
        { status: 400 }
      );
    }

    const requested = body.counts ?? DEFAULT_GENERATION_COUNTS;
    const counts = {
      flashcard: clamp(requested.flashcard, PER_TYPE_CAP),
      mcq: clamp(requested.mcq, PER_TYPE_CAP),
      freeResponse: clamp(requested.freeResponse, PER_TYPE_CAP),
    };
    const total = counts.flashcard + counts.mcq + counts.freeResponse;
    if (total < 1) {
      return NextResponse.json(
        { error: "Request at least one question." },
        { status: 400 }
      );
    }
    if (total > TOTAL_CAP) {
      return NextResponse.json(
        { error: `Too many questions requested (max ${TOTAL_CAP} per generation).` },
        { status: 400 }
      );
    }

    // On expand, gather existing question fronts so generation avoids duplicates.
    let avoidQuestions: string[] = [];
    if (body.excludeSetId) {
      avoidQuestions = container.questionService
        .getAllForSet(body.excludeSetId)
        .map((q) => q.front);
    }

    logger.info("api/generate", "request received", {
      sourceChars: body.sourceText.length,
      counts,
      excludeSetId: body.excludeSetId ?? null,
      avoidCount: avoidQuestions.length,
    });

    const usageRef: { current: AIUsage | null } = { current: null };
    const result = await container.generationService.generateQuestions({
      sourceText: body.sourceText,
      counts,
      avoidQuestions,
      onUsage: (u) => {
        usageRef.current = u;
      },
    });

    logger.info("api/generate", "request succeeded", {
      topics: result.topics.length,
      questions: result.questions.length,
      costUsd: usageRef.current?.costUsd ?? null,
    });
    return NextResponse.json({ ...result, cost: usageRef.current });
  } catch (err) {
    logger.error("api/generate", "request failed", describeError(err));
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Generation failed" },
      { status: 500 }
    );
  }
}
