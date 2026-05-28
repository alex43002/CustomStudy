import fs from "fs";
import path from "path";
import { NextRequest, NextResponse } from "next/server";
import { logger, describeError } from "@/lib/logger";

/** SQLite file magic — the first 16 bytes of any valid SQLite database. */
const SQLITE_MAGIC = Buffer.from("SQLite format 3\0", "binary");

function dbPath(): string {
  return (
    process.env.CUSTOMSTUDY_DB_PATH ??
    path.join(process.cwd(), "data", "customstudy.db")
  );
}

/**
 * Stages an uploaded SQLite file for restore.
 *
 * On the next server start, `instrumentation.register()` swaps the live DB
 * with the staged file (after taking a safety copy of the current one). This
 * deferred-apply pattern keeps the running process from holding a stale
 * connection to a replaced file.
 */
export async function POST(req: NextRequest) {
  try {
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Multipart 'file' field is required" },
        { status: 400 }
      );
    }

    const bytes = Buffer.from(await file.arrayBuffer());
    if (bytes.length < 16 || !bytes.subarray(0, 16).equals(SQLITE_MAGIC)) {
      logger.warn("api/data/restore", "rejected upload — not a SQLite file", {
        sizeBytes: bytes.length,
      });
      return NextResponse.json(
        { error: "That file isn't a SQLite database." },
        { status: 400 }
      );
    }

    const stagingPath = dbPath() + ".staging";
    // Ensure the directory exists (fresh install / unusual CUSTOMSTUDY_DB_PATH).
    fs.mkdirSync(path.dirname(stagingPath), { recursive: true });
    fs.writeFileSync(stagingPath, new Uint8Array(bytes));

    logger.info("api/data/restore", "restore staged", {
      stagingPath,
      sizeBytes: bytes.length,
    });

    return NextResponse.json({
      staged: true,
      applyOnRestart: true,
      sizeBytes: bytes.length,
    });
  } catch (err) {
    logger.error("api/data/restore", "restore failed", describeError(err));
    return NextResponse.json(
      { error: "Restore upload failed" },
      { status: 500 }
    );
  }
}

/** Body size cap — Next.js defaults are generous; this is a safety belt. */
export const maxDuration = 60;
