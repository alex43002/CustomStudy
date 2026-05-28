import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Timezone the UI pins every displayed timestamp to. IANA name handles DST
 * automatically (EST in winter, EDT in summer) — `Intl` will pick the right
 * zone abbreviation per date.
 */
export const APP_TIME_ZONE = "America/New_York";

export function formatDate(timestamp: number): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: APP_TIME_ZONE,
  }).format(new Date(timestamp));
}

/**
 * Time-of-day string in Eastern time with millisecond precision —
 * e.g. `1:23:45.789 PM`. Compact enough for table columns; pair with a
 * `title={formatDateTime(ts)}` tooltip when the full date is useful.
 */
export function formatTimeOfDay(timestamp: number): string {
  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    fractionalSecondDigits: 3,
    hour12: true,
    timeZone: APP_TIME_ZONE,
  }).format(new Date(timestamp));
}

/**
 * Full human-readable date + time in Eastern time, including the zone
 * abbreviation (EST or EDT depending on the date) — e.g.
 * `May 26, 2026 at 1:23:45 PM EDT`.
 */
export function formatDateTime(timestamp: number): string {
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "long",
    timeZone: APP_TIME_ZONE,
  }).format(new Date(timestamp));
}

/**
 * YYYY-MM-DD for `timestamp` interpreted in {@link APP_TIME_ZONE}.
 * `en-CA`'s ISO-like output guarantees the YYYY-MM-DD shape regardless of locale.
 */
export function formatDayKey(timestamp: number): string {
  return new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: APP_TIME_ZONE,
  }).format(new Date(timestamp));
}

/**
 * Looks up the wall-clock offset of {@link APP_TIME_ZONE} at the given ts,
 * in minutes east of UTC (e.g. `-300` for EST, `-240` for EDT). Uses Intl's
 * `shortOffset` so DST transitions are handled automatically.
 */
function offsetMinutesAt(ts: number): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: APP_TIME_ZONE,
    timeZoneName: "shortOffset",
  }).formatToParts(new Date(ts));
  const tag = parts.find((p) => p.type === "timeZoneName")?.value ?? "GMT+0";
  // Accept "GMT", "GMT+5", "GMT-5", "GMT-04:30", etc.
  const m = tag.match(/GMT(?:([+-])(\d{1,2})(?::?(\d{2}))?)?/);
  if (!m || !m[1]) return 0;
  const sign = m[1] === "-" ? -1 : 1;
  const hours = Number(m[2]);
  const minutes = Number(m[3] ?? 0);
  return sign * (hours * 60 + minutes);
}

/**
 * Start ms of a `YYYY-MM-DD` day interpreted in {@link APP_TIME_ZONE}, DST-correct.
 * Strategy: anchor on UTC midnight of that date, ask Intl for the zone's offset
 * at that moment, then shift so the same wall-clock instant becomes 00:00 in
 * the zone. DST transitions are at 2 AM (not midnight) so the offset at the
 * day's local midnight matches the offset at its UTC midnight.
 */
export function dayKeyToStart(dayKey: string): number {
  const utcMidnight = Date.parse(`${dayKey}T00:00:00.000Z`);
  if (Number.isNaN(utcMidnight)) return 0;
  return utcMidnight - offsetMinutesAt(utcMidnight) * 60_000;
}

/**
 * `[start, end)` ms window for a `YYYY-MM-DD` day in {@link APP_TIME_ZONE}.
 * `end` is the next day's start, so the window is 23 h, 24 h, or 25 h
 * depending on DST.
 */
export function dayKeyToWindow(dayKey: string): { start: number; end: number } {
  const start = dayKeyToStart(dayKey);
  // 25 hours is enough to cross any DST gap (max 1 h forward). Re-snap to
  // the start of whatever local day that lands in.
  const probe = start + 25 * 60 * 60 * 1000;
  const end = dayKeyToStart(formatDayKey(probe));
  return { start, end };
}

/** Start ms of "today" in {@link APP_TIME_ZONE}. */
export function startOfTodayInZone(now: number = Date.now()): number {
  return dayKeyToStart(formatDayKey(now));
}

export function formatRelativeDate(timestamp: number): string {
  const now = Date.now();
  const diff = now - timestamp;
  const minutes = Math.floor(diff / 60_000);
  const hours = Math.floor(diff / 3_600_000);
  const days = Math.floor(diff / 86_400_000);

  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  if (hours < 24) return `${hours}h ago`;
  if (days < 7) return `${days}d ago`;
  return formatDate(timestamp);
}

export function truncate(str: string, maxLength: number): string {
  if (str.length <= maxLength) return str;
  return str.slice(0, maxLength).trimEnd() + "…";
}

export function estimateReadingMinutes(questionCount: number): number {
  return Math.round(questionCount * 0.5);
}
