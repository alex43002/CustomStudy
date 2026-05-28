import { NextRequest, NextResponse } from "next/server";
import { container } from "@/lib/container";
import { logger, describeError } from "@/lib/logger";
import type { SessionType, SessionAnswer } from "@/types";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      action: "create" | "complete";
      studySetId?: string;
      type?: SessionType;
      questionCount?: number;
      sessionId?: string;
      answers?: SessionAnswer[];
    };

    if (body.action === "create") {
      if (!body.studySetId || !body.type || !body.questionCount) {
        return NextResponse.json(
          { error: "studySetId, type, questionCount required" },
          { status: 400 }
        );
      }
      const session = container.sessionService.createSession({
        studySetId: body.studySetId,
        type: body.type,
        questionCount: body.questionCount,
      });
      logger.info("api/sessions", "session created", {
        sessionId: session.id,
        studySetId: body.studySetId,
        type: body.type,
      });
      return NextResponse.json(session, { status: 201 });
    }

    if (body.action === "complete") {
      if (!body.sessionId || !Array.isArray(body.answers)) {
        return NextResponse.json(
          { error: "sessionId and answers required" },
          { status: 400 }
        );
      }
      const result = container.sessionService.completeSession(
        body.sessionId,
        body.answers
      );
      if (!result) {
        return NextResponse.json({ error: "Session not found" }, { status: 404 });
      }
      logger.info("api/sessions", "session completed", {
        sessionId: body.sessionId,
        score: result.score,
        answers: result.totalAnswers,
      });
      return NextResponse.json(result);
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (err) {
    logger.error("api/sessions", "POST failed", describeError(err));
    return NextResponse.json(
      { error: "Session operation failed" },
      { status: 500 }
    );
  }
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const sessionId = searchParams.get("sessionId");
  if (!sessionId) {
    return NextResponse.json({ error: "sessionId required" }, { status: 400 });
  }
  try {
    const result = container.sessionService.getSession(sessionId);
    if (!result) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    return NextResponse.json(result);
  } catch (err) {
    logger.error("api/sessions", "GET failed", {
      sessionId,
      ...describeError(err),
    });
    return NextResponse.json(
      { error: "Failed to fetch session" },
      { status: 500 }
    );
  }
}
