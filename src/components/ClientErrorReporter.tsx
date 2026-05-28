"use client";

import { useEffect } from "react";
import { reportClientError } from "@/lib/clientLogger";

/**
 * Mounts global browser error handlers that forward uncaught errors and
 * unhandled promise rejections to the server log file via /api/log.
 * Renders nothing.
 */
export function ClientErrorReporter() {
  useEffect(() => {
    const onError = (e: ErrorEvent) => {
      reportClientError("window.onerror", e.message || "uncaught error", {
        source: e.filename,
        line: e.lineno,
        col: e.colno,
        stack: e.error instanceof Error ? e.error.stack : undefined,
      });
    };

    const onRejection = (e: PromiseRejectionEvent) => {
      const reason = e.reason;
      reportClientError(
        "unhandledrejection",
        reason instanceof Error ? reason.message : String(reason),
        { stack: reason instanceof Error ? reason.stack : undefined }
      );
    };

    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
    };
  }, []);

  return null;
}
