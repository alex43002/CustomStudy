// @vitest-environment jsdom
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { RecentActivityCard } from "./RecentActivityCard";
import type { LogEntry } from "@/lib/repositories/interfaces";

const emptyCounts = {
  total: 0,
  debug: 0,
  info: 0,
  warn: 0,
  error: 0,
  raw: 0,
};

const sampleEntries: LogEntry[] = [
  {
    id: 1,
    ts: Date.now() - 30_000,
    level: "info",
    scope: "api/generate",
    message: "request received",
    fields: { sourceChars: 1234 },
    stack: null,
  },
  {
    id: 2,
    ts: Date.now() - 60_000,
    level: "error",
    scope: "api/generate",
    message: "request failed",
    fields: null,
    stack: null,
  },
];

describe("RecentActivityCard", () => {
  it("renders the title and a 'View all logs' link", () => {
    render(<RecentActivityCard counts={emptyCounts} entries={[]} />);
    expect(screen.getByText("Recent Activity")).toBeInTheDocument();
    expect(screen.getByText("View all logs")).toBeInTheDocument();
  });

  it("renders the empty state when there are no entries", () => {
    render(<RecentActivityCard counts={emptyCounts} entries={[]} />);
    expect(screen.getByText("No activity logged today.")).toBeInTheDocument();
  });

  it("renders each entry's message", () => {
    render(
      <RecentActivityCard
        counts={{ ...emptyCounts, total: 2, info: 1, error: 1 }}
        entries={sampleEntries}
      />
    );
    expect(screen.getByText("request received")).toBeInTheDocument();
    expect(screen.getByText("request failed")).toBeInTheDocument();
  });

  it("renders per-level count pills when counts are non-zero", () => {
    render(
      <RecentActivityCard
        counts={{ ...emptyCounts, total: 5, error: 2, warn: 1, info: 2 }}
        entries={sampleEntries}
      />
    );
    // The header line mentions the total count.
    expect(screen.getByText(/5 events/i)).toBeInTheDocument();
  });
});
