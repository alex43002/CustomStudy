import { NextResponse } from "next/server";
import { container } from "@/lib/container";
import { logger, describeError } from "@/lib/logger";

/**
 * Returns every tag in use across all study sets with its set count, sorted
 * by count desc. Powers the chip row in the dashboard filter UI.
 */
export async function GET() {
  try {
    const tags = container.studySetService.listAllTags();
    return NextResponse.json({ tags });
  } catch (err) {
    logger.error("api/study-sets/tags", "GET failed", describeError(err));
    return NextResponse.json(
      { error: "Failed to load tags" },
      { status: 500 }
    );
  }
}
