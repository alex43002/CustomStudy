import { NextRequest, NextResponse } from "next/server";
import { container } from "@/lib/container";
import { logger, describeError } from "@/lib/logger";
import type { SessionType, QuestionType } from "@/types";

const QUESTION_TYPES: QuestionType[] = ["flashcard", "mcq", "freeResponse"];

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ studySetId: string }> }
) {
  const { studySetId } = await params;
  const { searchParams } = new URL(req.url);

  try {
    // ?counts=true — question counts by type (study-set detail page)
    if (searchParams.get("counts") === "true") {
      return NextResponse.json(
        container.questionService.getCountsByType(studySetId)
      );
    }

    // ?all=true — every question incl. hidden (question bank browser)
    if (searchParams.get("all") === "true") {
      return NextResponse.json(
        container.questionService.getAllForSet(studySetId)
      );
    }

    // ?mode=<SessionType>&limit=<n> — questions for a study session
    const mode = (searchParams.get("mode") ?? "flashcard") as SessionType;
    const limit = parseInt(searchParams.get("limit") ?? "100", 10);
    const questions = container.questionService.getForStudy(
      studySetId,
      mode,
      limit
    );
    logger.info("api/questions", "served study questions", {
      studySetId,
      mode,
      count: questions.length,
    });
    return NextResponse.json(questions);
  } catch (err) {
    logger.error("api/questions", "GET failed", {
      studySetId,
      ...describeError(err),
    });
    return NextResponse.json(
      { error: "Failed to fetch questions" },
      { status: 500 }
    );
  }
}

/** Creates a single manually-authored question. */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ studySetId: string }> }
) {
  const { studySetId } = await params;
  try {
    const body = (await req.json()) as {
      type?: string;
      topicId?: string | null;
      front?: string;
      back?: string;
      options?: string[];
      difficulty?: number;
    };

    if (!QUESTION_TYPES.includes(body.type as QuestionType)) {
      return NextResponse.json({ error: "Invalid question type" }, { status: 400 });
    }
    const type = body.type as QuestionType;
    const front = (body.front ?? "").trim();
    const options = (body.options ?? []).map((o) => o.trim());
    const back = (body.back ?? "").trim();
    const difficulty = Math.min(5, Math.max(1, Math.round(body.difficulty ?? 3))) as
      | 1 | 2 | 3 | 4 | 5;

    if (!front) {
      return NextResponse.json({ error: "Question text is required" }, { status: 400 });
    }
    if (type === "mcq") {
      if (options.length !== 4 || options.some((o) => !o)) {
        return NextResponse.json(
          { error: "MCQ questions need exactly 4 non-empty options" },
          { status: 400 }
        );
      }
      if (!options.includes(back)) {
        return NextResponse.json(
          { error: "The correct answer must be one of the options" },
          { status: 400 }
        );
      }
    } else if (!back) {
      return NextResponse.json({ error: "An answer is required" }, { status: 400 });
    }

    const question = container.questionService.addQuestion(studySetId, {
      type,
      topicId: body.topicId ?? null,
      front,
      back,
      options: type === "mcq" ? options : [],
      difficulty,
    });

    logger.info("api/questions", "manual question created", {
      studySetId,
      questionId: question.id,
      type,
    });
    return NextResponse.json(question, { status: 201 });
  } catch (err) {
    logger.error("api/questions", "POST failed", {
      studySetId,
      ...describeError(err),
    });
    return NextResponse.json(
      { error: "Failed to create question" },
      { status: 500 }
    );
  }
}
