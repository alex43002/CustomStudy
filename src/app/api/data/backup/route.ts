import fs from "fs";
import os from "os";
import path from "path";
import { getDb } from "@/lib/db";
import { logger, describeError } from "@/lib/logger";

/**
 * Downloads a consistent snapshot of the live SQLite DB.
 *
 * Uses better-sqlite3's online backup API to copy to a tmp file (does not
 * block other readers/writers), reads the snapshot into memory, deletes the
 * tmp file, and streams it as an attachment. For a personal-scale DB (~MB)
 * the round-trip is fine without true streaming.
 */
export async function GET() {
  const db = getDb();
  const tmp = path.join(
    os.tmpdir(),
    `customstudy-backup-${Date.now()}-${process.pid}.db`
  );
  try {
    // better-sqlite3 backup returns a Promise<{ totalPages, remainingPages }>.
    await db.backup(tmp);
    const buf = fs.readFileSync(tmp);
    try {
      fs.unlinkSync(tmp);
    } catch {
      // tmp cleanup is best-effort
    }

    const stamp = new Date()
      .toISOString()
      .replace(/[:.]/g, "-")
      .slice(0, 19);
    const filename = `customstudy-backup-${stamp}.db`;

    logger.info("api/data/backup", "backup served", {
      sizeBytes: buf.length,
      filename,
    });

    return new Response(new Uint8Array(buf), {
      headers: {
        "Content-Type": "application/octet-stream",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Content-Length": String(buf.length),
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    try {
      fs.unlinkSync(tmp);
    } catch {
      // ignore
    }
    logger.error("api/data/backup", "backup failed", describeError(err));
    return new Response(
      JSON.stringify({ error: "Backup failed" }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
}
