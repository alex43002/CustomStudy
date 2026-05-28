"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ChevronDown,
  Search,
  Trash2,
  Calendar,
  Filter,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { cn, formatDateTime, formatTimeOfDay } from "@/lib/utils";
import type {
  LogEntry,
  LogLevel,
  LogQueryResult,
} from "@/lib/repositories/interfaces";

const PAGE_SIZE = 100;
const DEBOUNCE_MS = 200;
const ALL_LEVELS: readonly LogLevel[] = [
  "error",
  "warn",
  "info",
  "debug",
  "raw",
];

const LEVEL_STYLES: Record<LogLevel, { selected: string; idle: string }> = {
  error: {
    selected: "bg-red-500/20 text-red-300 border-red-500/40",
    idle: "border-red-500/20 text-red-400 hover:bg-red-500/10",
  },
  warn: {
    selected: "bg-amber-500/20 text-amber-300 border-amber-500/40",
    idle: "border-amber-500/20 text-amber-400 hover:bg-amber-500/10",
  },
  info: {
    selected: "bg-blue-500/20 text-blue-300 border-blue-500/40",
    idle: "border-blue-500/20 text-blue-400 hover:bg-blue-500/10",
  },
  debug: {
    selected: "bg-white/[0.12] text-foreground border-white/20",
    idle: "border-white/10 text-muted-foreground hover:bg-white/[0.04]",
  },
  raw: {
    selected: "bg-white/[0.12] text-foreground border-white/20",
    idle: "border-white/10 text-muted-foreground hover:bg-white/[0.04]",
  },
};

interface LogViewerProps {
  initialDates: { date: string; count: number }[];
  logDir: string;
}

export function LogViewer({ initialDates, logDir }: LogViewerProps) {
  const [dates, setDates] = useState(initialDates);
  const [date, setDate] = useState<string>(initialDates[0]?.date ?? "");
  const [level, setLevel] = useState<LogLevel | "all">("all");
  const [scope, setScope] = useState<string>("");
  const [searchText, setSearchText] = useState("");
  const [debouncedQ, setDebouncedQ] = useState("");
  const [page, setPage] = useState(0);
  const [data, setData] = useState<LogQueryResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState<Set<number>>(new Set());
  const [purgeOpen, setPurgeOpen] = useState(false);
  const [purgeChoice, setPurgeChoice] = useState<number>(30);
  const [refreshKey, setRefreshKey] = useState(0);

  // Debounce the search input so we don't fire on every keystroke.
  useEffect(() => {
    const t = setTimeout(() => setDebouncedQ(searchText), DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [searchText]);

  // Reset page when filters change.
  useEffect(() => {
    setPage(0);
  }, [date, level, scope, debouncedQ]);

  // Fetch entries whenever a filter or page changes.
  const reqIdRef = useRef(0);
  useEffect(() => {
    const reqId = ++reqIdRef.current;
    setLoading(true);
    const params = new URLSearchParams();
    if (date) params.set("date", date);
    if (level !== "all") params.set("level", level);
    if (scope) params.set("scope", scope);
    if (debouncedQ) params.set("q", debouncedQ);
    params.set("limit", String(PAGE_SIZE));
    params.set("offset", String(page * PAGE_SIZE));

    fetch(`/api/logs/entries?${params.toString()}`)
      .then((r) => r.json() as Promise<LogQueryResult>)
      .then((d) => {
        if (reqId !== reqIdRef.current) return; // stale response
        setData(d);
      })
      .catch(() => toast.error("Failed to load logs"))
      .finally(() => {
        if (reqId === reqIdRef.current) setLoading(false);
      });
  }, [date, level, scope, debouncedQ, page, refreshKey]);

  const toggleExpand = (id: number) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const totalPages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1;
  const scopeOptions = useMemo(() => data?.scopes ?? [], [data]);

  const handlePurge = async () => {
    setPurgeOpen(false);
    try {
      const res = await fetch("/api/logs/purge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ olderThanDays: purgeChoice }),
      });
      const body = (await res.json()) as { deleted?: number; error?: string };
      if (!res.ok) throw new Error(body.error ?? "Purge failed");
      toast.success(
        `Deleted ${body.deleted ?? 0} log row${body.deleted === 1 ? "" : "s"}`
      );
      // Refresh dates + entries.
      const datesRes = await fetch("/api/logs");
      if (datesRes.ok) {
        const { dates: nextDates } = (await datesRes.json()) as {
          dates: typeof initialDates;
        };
        setDates(nextDates);
        if (!nextDates.some((d) => d.date === date)) {
          setDate(nextDates[0]?.date ?? "");
        }
      }
      // Re-run the entries fetch with the same filters.
      setRefreshKey((k) => k + 1);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Purge failed");
    }
  };

  return (
    <div className="space-y-4">
      {/* Filter bar */}
      <div className="glass rounded-2xl p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          {/* Date dropdown */}
          <label className="inline-flex items-center gap-2 text-xs text-muted-foreground">
            <Calendar className="h-3.5 w-3.5" />
            Date
            <select
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="rounded-lg bg-muted/50 border border-white/10 px-2 py-1 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary/40"
            >
              {dates.length === 0 && <option value="">No logs yet</option>}
              {dates.map((d) => (
                <option key={d.date} value={d.date}>
                  {d.date} ({d.count})
                </option>
              ))}
            </select>
          </label>

          {/* Scope dropdown */}
          <label className="inline-flex items-center gap-2 text-xs text-muted-foreground">
            <Filter className="h-3.5 w-3.5" />
            Scope
            <select
              value={scope}
              onChange={(e) => setScope(e.target.value)}
              className="rounded-lg bg-muted/50 border border-white/10 px-2 py-1 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary/40 min-w-[160px]"
            >
              <option value="">All scopes</option>
              {scopeOptions.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>

          {/* Search */}
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Search message and fields…"
              className="w-full rounded-lg bg-muted/50 border border-white/10 pl-8 pr-2 py-1.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary/40"
            />
          </div>

          {/* Purge */}
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setPurgeOpen(true)}
            className="gap-1.5 text-muted-foreground hover:text-red-400 hover:bg-red-500/10 rounded-lg"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Purge
          </Button>
        </div>

        {/* Level chips */}
        <div className="flex flex-wrap gap-1.5">
          <LevelChip
            label="All"
            count={data ? sumCounts(data.levelCounts) : 0}
            selected={level === "all"}
            onClick={() => setLevel("all")}
          />
          {ALL_LEVELS.map((lvl) => (
            <LevelChip
              key={lvl}
              label={lvl}
              count={data?.levelCounts[lvl] ?? 0}
              selected={level === lvl}
              tone={lvl}
              onClick={() => setLevel(lvl)}
            />
          ))}
        </div>
      </div>

      {/* Entries table */}
      <div className="glass rounded-2xl overflow-hidden">
        {loading && !data ? (
          <div className="flex items-center justify-center py-16">
            <div className="w-6 h-6 rounded-full border-2 border-primary border-t-transparent animate-spin" />
          </div>
        ) : !data || data.entries.length === 0 ? (
          <div className="py-16 text-center text-sm text-muted-foreground">
            No entries match the current filters.
          </div>
        ) : (
          <ul className="divide-y divide-white/[0.06]">
            {data.entries.map((entry) => (
              <LogRow
                key={entry.id}
                entry={entry}
                expanded={expanded.has(entry.id)}
                onToggle={() => toggleExpand(entry.id)}
              />
            ))}
          </ul>
        )}
      </div>

      {/* Pagination + total */}
      {data && data.total > 0 && (
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>
            {data.total.toLocaleString()} entr
            {data.total === 1 ? "y" : "ies"}
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              disabled={page === 0 || loading}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
            >
              Prev
            </Button>
            <span className="tabular-nums">
              Page {page + 1} of {totalPages}
            </span>
            <Button
              variant="ghost"
              size="sm"
              disabled={page + 1 >= totalPages || loading}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      )}

      {/* File-on-disk footer */}
      <p className="text-[11px] text-muted-foreground">
        Also written to{" "}
        <span className="font-mono text-foreground/70">{logDir}</span>
        {date && (
          <>
            {" · selected day: "}
            <span className="font-mono text-foreground/70">{date}</span>
          </>
        )}
      </p>

      {/* Purge confirm dialog */}
      <Dialog open={purgeOpen} onOpenChange={setPurgeOpen}>
        <DialogContent className="bg-background border-white/10">
          <DialogHeader>
            <DialogTitle>Delete log rows</DialogTitle>
            <DialogDescription>
              Removes rows from the database. The on-disk log files in{" "}
              <span className="font-mono">{logDir}</span> are not touched.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <label className="text-xs text-muted-foreground">
              Delete rows older than
            </label>
            <select
              value={purgeChoice}
              onChange={(e) => setPurgeChoice(Number(e.target.value))}
              className="w-full rounded-lg bg-muted/50 border border-white/10 px-2 py-1.5 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary/40"
            >
              <option value={7}>7 days</option>
              <option value={30}>30 days</option>
              <option value={90}>90 days</option>
              <option value={0}>everything (clear all)</option>
            </select>
          </div>
          <DialogFooter>
            <Button
              variant="ghost"
              onClick={() => setPurgeOpen(false)}
              className="rounded-lg"
            >
              Cancel
            </Button>
            <Button
              onClick={handlePurge}
              className="rounded-lg bg-red-500 hover:bg-red-600 text-white"
            >
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function sumCounts(counts: Record<LogLevel, number>): number {
  return ALL_LEVELS.reduce((sum, l) => sum + (counts[l] ?? 0), 0);
}

interface LevelChipProps {
  label: string;
  count: number;
  selected: boolean;
  tone?: LogLevel;
  onClick: () => void;
}
function LevelChip({ label, count, selected, tone, onClick }: LevelChipProps) {
  const styles = tone
    ? LEVEL_STYLES[tone]
    : {
        selected: "bg-primary/20 text-primary border-primary/40",
        idle: "border-white/10 text-muted-foreground hover:bg-white/[0.04]",
      };
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-1.5 px-2 py-1 rounded-full border text-[11px] font-medium uppercase tracking-wide transition-colors cursor-pointer",
        selected ? styles.selected : styles.idle
      )}
    >
      <span>{label}</span>
      <span className="tabular-nums opacity-70 normal-case lowercase">
        {count}
      </span>
    </button>
  );
}

interface LogRowProps {
  entry: LogEntry;
  expanded: boolean;
  onToggle: () => void;
}
function LogRow({ entry, expanded, onToggle }: LogRowProps) {
  const time = formatTimeOfDay(entry.ts);
  const fullDateTime = formatDateTime(entry.ts);
  const levelStyle = LEVEL_STYLES[entry.level].selected;
  const hasDetail =
    (entry.fields && Object.keys(entry.fields).length > 0) ||
    (entry.stack && entry.stack.length > 0);

  return (
    <li>
      <button
        type="button"
        onClick={onToggle}
        className="w-full flex items-start gap-3 px-4 py-2.5 text-left text-xs hover:bg-white/[0.03] transition-colors cursor-pointer"
      >
        <span
          className="font-mono text-[11px] text-muted-foreground tabular-nums w-32 flex-shrink-0"
          title={fullDateTime}
        >
          {time}
        </span>
        <span
          className={cn(
            "inline-flex items-center text-[10px] font-medium uppercase tracking-wide px-1.5 py-0.5 rounded border flex-shrink-0 w-14 justify-center",
            levelStyle
          )}
        >
          {entry.level}
        </span>
        <span className="font-mono text-[11px] text-muted-foreground w-40 truncate flex-shrink-0">
          {entry.scope}
        </span>
        <span className="text-foreground/85 line-clamp-2 flex-1 break-words">
          {entry.message}
        </span>
        <ChevronDown
          className={cn(
            "h-3.5 w-3.5 text-muted-foreground flex-shrink-0 transition-transform",
            !hasDetail && "opacity-30",
            expanded && "rotate-180"
          )}
        />
      </button>
      <AnimatePresence initial={false}>
        {expanded && hasDetail && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="overflow-hidden border-t border-white/[0.06] bg-black/30"
          >
            <div className="px-4 py-3 space-y-3 text-[11px]">
              <div>
                <p className="text-muted-foreground uppercase tracking-wide text-[10px] mb-1">
                  When
                </p>
                <p className="font-mono text-foreground/80">{fullDateTime}</p>
              </div>
              {entry.fields && (
                <div>
                  <p className="text-muted-foreground uppercase tracking-wide text-[10px] mb-1.5">
                    Fields
                  </p>
                  <pre className="font-mono text-foreground/85 whitespace-pre-wrap break-all">
                    {JSON.stringify(entry.fields, null, 2)}
                  </pre>
                </div>
              )}
              {entry.stack && (
                <div>
                  <p className="text-muted-foreground uppercase tracking-wide text-[10px] mb-1.5">
                    Stack
                  </p>
                  <pre className="font-mono text-foreground/70 whitespace-pre-wrap break-all overflow-x-auto">
                    {entry.stack}
                  </pre>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </li>
  );
}
