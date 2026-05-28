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
      logger.warn("api/study-sets/[id]", "study set not found", { id });
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    return NextResponse.json(set);
  } catch (err) {
    logger.error("api/study-sets/[id]", "GET failed", {
      id,
      ...describeError(err),
    });
    return NextResponse.json(
      { error: "Failed to fetch study set" },
      { status: 500 }
    );
  }
}

const TAG_PATTERN = /^[\p{L}\p{N} \-_/.]{1,32}$/u;

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  try {
    const set = container.studySetService.getSetWithStats(id);
    if (!set) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    const body = (await req.json()) as {
      isFavorite?: boolean;
      tags?: string[];
    };

    if (typeof body.isFavorite === "boolean") {
      container.studySetService.setFavorite(id, body.isFavorite);
    }
    if (Array.isArray(body.tags)) {
      const clean: string[] = [];
      for (const raw of body.tags) {
        if (typeof raw !== "string") continue;
        const t = raw.trim();
        if (t.length === 0) continue;
        if (!TAG_PATTERN.test(t)) {
          return NextResponse.json(
            {
              error: `Tag "${t}" must be 1–32 characters of letters, numbers, spaces, dashes, slashes, dots, or underscores.`,
            },
            { status: 400 }
          );
        }
        clean.push(t);
      }
      container.studySetService.setTags(id, clean);
    }

    logger.info("api/study-sets/[id]", "study set patched", {
      id,
      favorite: body.isFavorite,
      tagCount: Array.isArray(body.tags) ? body.tags.length : undefined,
    });
    const updated = container.studySetService.getSetWithStats(id);
    return NextResponse.json(updated);
  } catch (err) {
    logger.error("api/study-sets/[id]", "PATCH failed", {
      id,
      ...describeError(err),
    });
    return NextResponse.json(
      { error: "Failed to update study set" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  try {
    const set = container.studySetService.getSetWithStats(id);
    if (!set) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    container.studySetService.deleteSet(id);
    logger.info("api/study-sets/[id]", "study set deleted", { id });
    return new NextResponse(null, { status: 204 });
  } catch (err) {
    logger.error("api/study-sets/[id]", "DELETE failed", {
      id,
      ...describeError(err),
    });
    return NextResponse.json(
      { error: "Failed to delete study set" },
      { status: 500 }
    );
  }
}
