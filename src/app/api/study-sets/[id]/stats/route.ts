import { NextRequest, NextResponse } from "next/server";
import { container } from "@/lib/container";
import { logger, describeError } from "@/lib/logger";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  try {
    const set = container.studySetService.getSetWithStats(id);
    if (!set) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    return NextResponse.json(container.statsService.getProgressStats(id));
  } catch (err) {
    logger.error("api/study-sets/stats", "GET failed", {
      id,
      ...describeError(err),
    });
    return NextResponse.json(
      { error: "Failed to load progress stats" },
      { status: 500 }
    );
  }
}
