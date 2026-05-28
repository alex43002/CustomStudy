import { NextRequest, NextResponse } from "next/server";
import { container } from "@/lib/container";
import { logger, describeError } from "@/lib/logger";
import type { UpdateQuestionData } from "@/lib/repositories/interfaces";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ studySetId: string; questionId: string }> }
) {
  try {
    const { questionId } = await params;
    const body = (await req.json()) as {
      starred?: boolean;
      hidden?: boolean;
      front?: string;
      back?: string;
      options?: string[];
      difficulty?: 1 | 2 | 3 | 4 | 5;
    };

    if (typeof body.starred === "boolean") {
      container.questionService.setStarred(questionId, body.starred);
    }
    if (typeof body.hidden === "boolean") {
      container.questionService.setHidden(questionId, body.hidden);
    }

    const edit: UpdateQuestionData = {};
    if (body.front !== undefined) edit.front = body.front;
    if (body.back !== undefined) edit.back = body.back;
    if (body.options !== undefined) edit.options = body.options;
    if (body.difficulty !== undefined) edit.difficulty = body.difficulty;
    if (Object.keys(edit).length > 0) {
      container.questionService.updateQuestion(questionId, edit);
    }

    logger.info("api/questions/item", "question updated", { questionId });
    return NextResponse.json({ ok: true });
  } catch (err) {
    logger.error("api/questions/item", "PATCH failed", describeError(err));
    return NextResponse.json({ error: "Failed to update question" }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ studySetId: string; questionId: string }> }
) {
  try {
    const { questionId } = await params;
    container.questionService.deleteQuestion(questionId);
    logger.info("api/questions/item", "question deleted", { questionId });
    return new NextResponse(null, { status: 204 });
  } catch (err) {
    logger.error("api/questions/item", "DELETE failed", describeError(err));
    return NextResponse.json({ error: "Failed to delete question" }, { status: 500 });
  }
}
