import Link from "next/link";
import { Activity, ChevronRight } from "lucide-react";
import { cn, formatRelativeDate } from "@/lib/utils";
import type { LogEntry, LogLevel } from "@/lib/repositories/interfaces";
import type { TodayCounts } from "@/lib/services/LogReaderService";

interface RecentActivityCardProps {
  counts: TodayCounts;
  entries: LogEntry[];
}

const LEVEL_STYLES: Record<LogLevel, string> = {
  error: "bg-red-500/15 text-red-400 border-red-500/30",
  warn: "bg-amber-500/15 text-amber-400 border-amber-500/30",
  info: "bg-blue-500/15 text-blue-400 border-blue-500/30",
  debug: "bg-white/[0.06] text-muted-foreground border-white/10",
  raw: "bg-white/[0.04] text-muted-foreground border-white/10",
};

function LevelPill({ level }: { level: LogLevel }) {
  return (
    <span
      className={cn(
        "inline-flex items-center text-[10px] font-medium uppercase tracking-wide px-1.5 py-0.5 rounded border",
        LEVEL_STYLES[level]
      )}
    >
      {level}
    </span>
  );
}

/**
 * Compact home-page card showing today's log activity at a glance.
 * Server-rendered — reads from the container directly, no client fetch.
 */
export function RecentActivityCard({
  counts,
  entries,
}: RecentActivityCardProps) {
  return (
    <section className="glass rounded-2xl p-5">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Activity className="h-4 w-4 text-primary" />
          <h2 className="text-sm font-semibold text-foreground">
            Recent Activity
          </h2>
          {counts.total > 0 && (
            <span className="text-xs text-muted-foreground">
              today · {counts.total} event{counts.total === 1 ? "" : "s"}
            </span>
          )}
        </div>
        <Link
          href="/logs"
          className="text-xs font-medium text-primary hover:underline inline-flex items-center gap-0.5"
        >
          View all logs
          <ChevronRight className="h-3 w-3" />
        </Link>
      </div>

      {counts.total > 0 && (
        <div className="flex flex-wrap gap-1.5 mb-4">
          {counts.error > 0 && (
            <LevelCountPill level="error" count={counts.error} />
          )}
          {counts.warn > 0 && (
            <LevelCountPill level="warn" count={counts.warn} />
          )}
          {counts.info > 0 && (
            <LevelCountPill level="info" count={counts.info} />
          )}
          {counts.debug > 0 && (
            <LevelCountPill level="debug" count={counts.debug} />
          )}
        </div>
      )}

      {entries.length === 0 ? (
        <p className="text-xs text-muted-foreground py-2">
          No activity logged today.
        </p>
      ) : (
        <ul className="space-y-1.5">
          {entries.map((entry) => (
            <li
              key={entry.id}
              className="flex items-center gap-2.5 text-xs leading-relaxed"
            >
              <span className="text-muted-foreground tabular-nums w-16 flex-shrink-0">
                {formatRelativeDate(entry.ts)}
              </span>
              <LevelPill level={entry.level} />
              <span className="text-muted-foreground font-mono text-[10px] w-32 truncate flex-shrink-0">
                {entry.scope}
              </span>
              <span className="text-foreground/85 truncate flex-1">
                {entry.message}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function LevelCountPill({ level, count }: { level: LogLevel; count: number }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full border tabular-nums",
        LEVEL_STYLES[level]
      )}
    >
      <span className="font-semibold">{count}</span>
      <span className="uppercase tracking-wide text-[10px]">{level}</span>
    </span>
  );
}
