import { NextRequest, NextResponse } from "next/server";
import { logger } from "@/lib/logger";

type ClientLevel = "debug" | "info" | "warn" | "error";

const LEVELS: ClientLevel[] = ["debug", "info", "warn", "error"];

/**
 * Client → server log bridge. Browser-side code posts here so that UI and
 * client errors land in the same persistent log file as server events.
 */
export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      level?: string;
      scope?: string;
      message?: string;
      fields?: Record<string, unknown>;
    };

    const level: ClientLevel = LEVELS.includes(body.level as ClientLevel)
      ? (body.level as ClientLevel)
      : "info";
    const scope = `client/${body.scope ?? "unknown"}`;

    logger[level](scope, body.message ?? "(no message)", body.fields);
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
}
