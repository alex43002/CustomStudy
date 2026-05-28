/**
 * Next.js instrumentation — runs once at server startup and on every
 * unhandled server error. Used here to give the log file a clear, dated
 * header per run, to apply any pending DB restore, and to capture errors
 * that escape route-level try/catch.
 */

import fs from "fs";
import path from "path";

const SQLITE_MAGIC = "SQLite format 3\0";

/**
 * If `/api/data/restore` staged a file, swap it in for the live DB before
 * any code opens the SQLite connection. Takes a safety copy of the current
 * DB alongside (`*-pre-restore-<ts>.db`) so a bad restore is recoverable.
 *
 * Runs BEFORE the logger is imported because importing the logger lazy-opens
 * the DB connection — we have to finish the file swap before that happens.
 */
function applyStagedRestore():
  | { applied: false }
  | { applied: true; from: string; backupOfPrevious: string | null } {
  const dbPath =
    process.env.CUSTOMSTUDY_DB_PATH ??
    path.join(process.cwd(), "data", "customstudy.db");
  const staging = dbPath + ".staging";

  if (!fs.existsSync(staging)) return { applied: false };

  // Verify the staged file is a real SQLite DB before swapping. Defensive —
  // /api/data/restore already validates, but the file could have been touched
  // by hand.
  try {
    const fd = fs.openSync(staging, "r");
    const buf = Buffer.alloc(16);
    fs.readSync(fd, buf, 0, 16, 0);
    fs.closeSync(fd);
    if (buf.toString("binary") !== SQLITE_MAGIC) {
      const quarantined = staging + ".invalid-" + Date.now();
      fs.renameSync(staging, quarantined);
      // eslint-disable-next-line no-console
      console.warn(
        `[startup] staged DB at ${staging} is not a SQLite file; quarantined as ${quarantined}`
      );
      return { applied: false };
    }
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error(`[startup] failed to verify staged restore: ${String(err)}`);
    return { applied: false };
  }

  // Take a safety copy of the current DB (only if it exists — fresh install
  // legitimately has no prior DB).
  let backupOfPrevious: string | null = null;
  if (fs.existsSync(dbPath)) {
    const stamp = new Date()
      .toISOString()
      .replace(/[:.]/g, "-")
      .slice(0, 19);
    backupOfPrevious =
      dbPath.replace(/\.db$/, "") + "-pre-restore-" + stamp + ".db";
    fs.renameSync(dbPath, backupOfPrevious);
  }

  fs.renameSync(staging, dbPath);
  // eslint-disable-next-line no-console
  console.log(
    `[startup] applied staged restore: ${staging} -> ${dbPath}` +
      (backupOfPrevious ? ` (prior DB saved at ${backupOfPrevious})` : "")
  );
  return { applied: true, from: staging, backupOfPrevious };
}

export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;

  const restoreResult = applyStagedRestore();

  const { logger, getLogFilePath, getLogDir } = await import("./lib/logger");

  logger.raw("");
  logger.raw(
    "================================================================"
  );
  logger.info("startup", "CustomStudy server started", {
    node: process.version,
    nodeEnv: process.env.NODE_ENV ?? "development",
    pid: process.pid,
    cwd: process.cwd(),
    logDir: getLogDir(),
    logFile: getLogFilePath(),
  });
  if (restoreResult.applied) {
    logger.info("startup", "applied staged DB restore", {
      stagingPath: restoreResult.from,
      priorDbBackup: restoreResult.backupOfPrevious,
    });
  }
  logger.raw(
    "================================================================"
  );
}

interface RequestErrorContext {
  routerKind?: string;
  routePath?: string;
  routeType?: string;
}

export async function onRequestError(
  err: unknown,
  request: { path?: string; method?: string },
  context: RequestErrorContext
): Promise<void> {
  const { logger, describeError } = await import("./lib/logger");
  logger.error("onRequestError", "unhandled server error", {
    ...describeError(err),
    path: request.path,
    method: request.method,
    routerKind: context.routerKind,
    routePath: context.routePath,
    routeType: context.routeType,
  });
}
