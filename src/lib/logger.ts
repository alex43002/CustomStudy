import fs from "fs";
import path from "path";
import Anthropic from "@anthropic-ai/sdk";
import { getDb } from "@/lib/db";
import { SqliteLogRepository } from "@/lib/repositories/SqliteLogRepository";
import type {
  ILogRepository,
  LogLevel,
} from "@/lib/repositories/interfaces";

type Fields = Record<string, unknown>;

function logDir(): string {
  return process.env.CUSTOMSTUDY_LOG_DIR ?? path.join(process.cwd(), "logs");
}

/** Tests run console-only so they never pollute real files or the live DB. */
function shouldPersist(): boolean {
  return !process.env.VITEST;
}

let dirReady = "";
function ensureDir(dir: string): void {
  if (dirReady === dir) return;
  try {
    fs.mkdirSync(dir, { recursive: true });
    dirReady = dir;
  } catch {
    // fall back to console-only
  }
}

/** Today's date as YYYY-MM-DD (UTC), used to name the dated log file. */
function todayUtc(): string {
  return new Date().toISOString().slice(0, 10);
}

let cachedDate = "";
let cachedDir = "";
let cachedPath = "";
/** Returns the absolute path of the log file for today, rotating on date change. */
function currentLogFile(): string {
  const date = todayUtc();
  const dir = logDir();
  if (date !== cachedDate || dir !== cachedDir) {
    cachedDate = date;
    cachedDir = dir;
    cachedPath = path.join(dir, `app-${date}.log`);
  }
  return cachedPath;
}

function safeJson(value: unknown): string {
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

function pad(text: string, width: number): string {
  return text.length >= width ? text : text + " ".repeat(width - text.length);
}

/** Builds one orderly, aligned log line; a stack (if present) follows indented. */
function format(
  level: LogLevel,
  scope: string,
  message: string,
  fields?: Fields
): string {
  const ts = new Date().toISOString();
  let line = `${ts}  ${pad(level.toUpperCase(), 5)}  ${pad(scope, 24)}  ${message}`;

  if (fields && Object.keys(fields).length > 0) {
    const { stack, ...rest } = fields as { stack?: unknown } & Fields;
    if (Object.keys(rest).length > 0) line += `  ${safeJson(rest)}`;
    if (typeof stack === "string" && stack.length > 0) {
      line +=
        "\n" +
        stack
          .split("\n")
          .map((l) => "      " + l)
          .join("\n");
    }
  }
  return line;
}

function writeFile(text: string): void {
  if (!shouldPersist()) return;
  ensureDir(logDir());
  try {
    fs.appendFileSync(currentLogFile(), text + "\n");
  } catch {
    // console already has the entry — never let logging crash the app
  }
}

// --- DB sink ------------------------------------------------------------

let _repo: ILogRepository | null = null;
/** Lazy-initializes the log repository (one connection per process). */
function getRepo(): ILogRepository {
  if (!_repo) {
    _repo = new SqliteLogRepository(getDb());
  }
  return _repo;
}

function writeDb(
  level: LogLevel,
  scope: string,
  message: string,
  fields: Fields | undefined,
  ts: number
): void {
  if (!shouldPersist()) return;
  try {
    const { stack, ...rest } = (fields ?? {}) as { stack?: unknown } & Fields;
    getRepo().insert({
      ts,
      level,
      scope,
      message,
      fields: Object.keys(rest).length > 0 ? rest : null,
      stack: typeof stack === "string" && stack.length > 0 ? stack : null,
    });
  } catch (err) {
    // Never crash on a logging-sink failure; surface it to the console only.
    console.error(
      `[logger] DB sink failed: ${err instanceof Error ? err.message : String(err)}`
    );
  }
}

// --- emit ---------------------------------------------------------------

function emit(level: LogLevel, scope: string, message: string, fields?: Fields): void {
  const ts = Date.now();
  const line = format(level, scope, message, fields);
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.log(line);
  writeFile(line);
  writeDb(level, scope, message, fields, ts);
}

/**
 * Structured logger. Every entry is fanned out to three sinks:
 *   1. console (always),
 *   2. the dated file `logs/app-YYYY-MM-DD.log` (rotates per write),
 *   3. the `logs` table in SQLite (the in-app viewer's source of truth).
 *
 * Sinks 2 and 3 are skipped when `VITEST` is set so tests stay clean.
 */
export const logger = {
  debug: (scope: string, message: string, fields?: Fields) =>
    emit("debug", scope, message, fields),
  info: (scope: string, message: string, fields?: Fields) =>
    emit("info", scope, message, fields),
  warn: (scope: string, message: string, fields?: Fields) =>
    emit("warn", scope, message, fields),
  error: (scope: string, message: string, fields?: Fields) =>
    emit("error", scope, message, fields),
  /** Writes a verbatim line (banners, separators) to console, file, and DB. */
  raw: (text: string) => {
    const ts = Date.now();
    console.log(text);
    writeFile(text);
    writeDb("raw", "—", text, undefined, ts);
  },
};

/** Absolute path of today's active log file — for the startup banner. */
export function getLogFilePath(): string {
  return currentLogFile();
}

/** Absolute path of the directory holding the dated log files. */
export function getLogDir(): string {
  return logDir();
}

/**
 * Unpacks an unknown thrown value into structured, loggable fields.
 * Anthropic SDK errors carry status / error type / request id — surface them.
 */
export function describeError(err: unknown): Fields {
  if (err instanceof Anthropic.APIError) {
    return {
      kind: "AnthropicAPIError",
      status: err.status,
      name: err.name,
      message: err.message,
      requestId: err.requestID ?? null,
      errorType:
        typeof err.error === "object" && err.error
          ? (err.error as { error?: { type?: string } }).error?.type ?? null
          : null,
      stack: err.stack,
    };
  }
  if (err instanceof Error) {
    return { kind: err.name, message: err.message, stack: err.stack };
  }
  return { kind: "Unknown", message: String(err) };
}
