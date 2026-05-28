type ClientLevel = "info" | "warn" | "error";

/**
 * Sends a log entry from the browser to the server's persistent log file
 * via the /api/log bridge. Fire-and-forget — never throws, never blocks.
 */
export function reportClientLog(
  level: ClientLevel,
  scope: string,
  message: string,
  fields?: Record<string, unknown>
): void {
  try {
    void fetch("/api/log", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ level, scope, message, fields }),
      keepalive: true,
    }).catch(() => {
      /* best-effort */
    });
  } catch {
    /* best-effort */
  }
}

export function reportClientError(
  scope: string,
  message: string,
  fields?: Record<string, unknown>
): void {
  reportClientLog("error", scope, message, fields);
}
