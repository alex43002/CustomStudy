import { NextResponse } from "next/server";
import { container } from "@/lib/container";
import { logger, describeError } from "@/lib/logger";
import type { AIUsage } from "@/lib/pricing";

/** Returns the stored reading guide (if any) and whether the source has changed. */
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  try {
    const state = container.readingGuideService.getGuide(id);
    logger.info("api/reading-guide", "guide fetched", {
      id,
      hasGuide: state.guide !== null,
      stale: state.stale,
    });
    return NextResponse.json(state);
  } catch (err) {
    logger.error("api/reading-guide", "GET failed", { id, ...describeError(err) });
    return NextResponse.json(
      { error: "Failed to load reading guide" },
      { status: 500 }
    );
  }
}

/** Generates a fresh reading guide for the study set and persists it. */
export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  try {
    const set = container.studySetService.getSetWithStats(id);
    if (!set) {
      return NextResponse.json({ error: "Study set not found" }, { status: 404 });
    }

    logger.info("api/reading-guide", "generation requested", {
      id,
      sourceChars: set.sourceText.length,
    });

    const usageRef: { current: AIUsage | null } = { current: null };
    const guide = await container.readingGuideService.generateAndSave(id, {
      onUsage: (u) => {
        usageRef.current = u;
      },
    });

    logger.info("api/reading-guide", "generation succeeded", {
      id,
      sections: guide.sections.length,
      costUsd: usageRef.current?.costUsd ?? null,
    });
    return NextResponse.json({ guide, stale: false, cost: usageRef.current });
  } catch (err) {
    logger.error("api/reading-guide", "generation failed", {
      id,
      ...describeError(err),
    });
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Reading guide generation failed",
      },
      { status: 500 }
    );
  }
}
