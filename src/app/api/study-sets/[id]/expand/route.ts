import { NextRequest, NextResponse } from "next/server";
import { container } from "@/lib/container";
import { logger, describeError } from "@/lib/logger";
import type { GeneratedTopic, GeneratedQuestion } from "@/types";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  try {
    const set = container.studySetService.getSetWithStats(id);
    if (!set) {
      return NextResponse.json({ error: "Study set not found" }, { status: 404 });
    }

    const body = (await req.json()) as {
      sourceText: string;
      topics: GeneratedTopic[];
      questions: GeneratedQuestion[];
    };

    if (!body.sourceText?.trim()) {
      return NextResponse.json(
        { error: "sourceText is required" },
        { status: 400 }
      );
    }

    logger.info("api/study-sets/expand", "expanding study set", {
      id,
      topics: body.topics?.length ?? 0,
      questions: body.questions?.length ?? 0,
    });

    container.studySetService.expandSet(id, {
      sourceText: body.sourceText,
      topics: body.topics ?? [],
      questions: body.questions ?? [],
    });

    logger.info("api/study-sets/expand", "study set expanded", { id });
    return NextResponse.json({ ok: true });
  } catch (err) {
    logger.error("api/study-sets/expand", "expand failed", {
      id,
      ...describeError(err),
    });
    return NextResponse.json(
      { error: "Failed to expand study set" },
      { status: 500 }
    );
  }
}
