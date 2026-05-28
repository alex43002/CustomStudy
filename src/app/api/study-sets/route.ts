import { NextRequest, NextResponse } from "next/server";
import { container } from "@/lib/container";
import { logger, describeError } from "@/lib/logger";
import type { GeneratedTopic, GeneratedQuestion } from "@/types";

export async function GET() {
  try {
    const sets = container.studySetService.getAllSets();
    logger.info("api/study-sets", "listed study sets", { count: sets.length });
    return NextResponse.json(sets);
  } catch (err) {
    logger.error("api/study-sets", "GET failed", describeError(err));
    return NextResponse.json(
      { error: "Failed to fetch study sets" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      name: string;
      description?: string;
      sourceText: string;
      topics: GeneratedTopic[];
      questions: GeneratedQuestion[];
    };

    if (!body.name?.trim()) {
      return NextResponse.json({ error: "name is required" }, { status: 400 });
    }
    if (!body.sourceText?.trim()) {
      return NextResponse.json(
        { error: "sourceText is required" },
        { status: 400 }
      );
    }

    logger.info("api/study-sets", "creating study set", {
      name: body.name.trim(),
      topics: body.topics?.length ?? 0,
      questions: body.questions?.length ?? 0,
    });

    const studySet = container.studySetService.createSet({
      name: body.name.trim(),
      description: body.description?.trim() ?? "",
      sourceText: body.sourceText,
      topics: body.topics ?? [],
      questions: body.questions ?? [],
    });

    logger.info("api/study-sets", "study set created", { id: studySet.id });
    return NextResponse.json(studySet, { status: 201 });
  } catch (err) {
    logger.error("api/study-sets", "POST failed", describeError(err));
    return NextResponse.json(
      { error: "Failed to create study set" },
      { status: 500 }
    );
  }
}
