import { describe, it, expect, vi, afterEach } from "vitest";
import {
  cn,
  truncate,
  formatRelativeDate,
  estimateReadingMinutes,
} from "./utils";

describe("cn", () => {
  it("merges class names", () => {
    expect(cn("a", "b")).toBe("a b");
  });

  it("resolves conflicting tailwind classes (last wins)", () => {
    expect(cn("p-2", "p-4")).toBe("p-4");
  });

  it("drops falsy values", () => {
    expect(cn("a", false, null, undefined, "b")).toBe("a b");
  });
});

describe("truncate", () => {
  it("leaves a short string unchanged", () => {
    expect(truncate("hello", 10)).toBe("hello");
  });

  it("leaves a string at exactly the limit unchanged", () => {
    expect(truncate("hello", 5)).toBe("hello");
  });

  it("truncates a long string and appends an ellipsis", () => {
    const result = truncate("hello world", 5);
    expect(result).toBe("hello…");
  });
});

describe("estimateReadingMinutes", () => {
  it.each([
    [0, 0],
    [10, 5],
    [25, 13],
    [50, 25],
  ])("estimates %i questions as %i minutes", (count, minutes) => {
    expect(estimateReadingMinutes(count)).toBe(minutes);
  });
});

describe("formatRelativeDate", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  function at(now: string) {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(now));
  }

  it("returns 'just now' for very recent timestamps", () => {
    at("2026-05-22T12:00:00Z");
    expect(formatRelativeDate(Date.now() - 30_000)).toBe("just now");
  });

  it("returns minutes for sub-hour timestamps", () => {
    at("2026-05-22T12:00:00Z");
    expect(formatRelativeDate(Date.now() - 15 * 60_000)).toBe("15m ago");
  });

  it("returns hours for sub-day timestamps", () => {
    at("2026-05-22T12:00:00Z");
    expect(formatRelativeDate(Date.now() - 5 * 3_600_000)).toBe("5h ago");
  });

  it("returns days for sub-week timestamps", () => {
    at("2026-05-22T12:00:00Z");
    expect(formatRelativeDate(Date.now() - 3 * 86_400_000)).toBe("3d ago");
  });

  it("returns an absolute date for timestamps older than a week", () => {
    at("2026-05-22T12:00:00Z");
    const result = formatRelativeDate(Date.now() - 30 * 86_400_000);
    expect(result).not.toMatch(/ago|just now/);
    expect(result).toMatch(/\d{4}/); // contains a year
  });
});
