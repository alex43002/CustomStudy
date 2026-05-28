// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { LogViewer } from "./LogViewer";
import type { LogQueryResult } from "@/lib/repositories/interfaces";

const sampleResult: LogQueryResult = {
  entries: [
    {
      id: 1,
      ts: Date.parse("2026-05-26T12:00:00.000Z"),
      level: "info",
      scope: "api/test",
      message: "hello world",
      fields: { x: 1 },
      stack: null,
    },
    {
      id: 2,
      ts: Date.parse("2026-05-26T12:01:00.000Z"),
      level: "error",
      scope: "api/test",
      message: "boom",
      fields: null,
      stack: "Error: boom",
    },
  ],
  total: 2,
  scopes: ["api/test"],
  levelCounts: { debug: 0, info: 1, warn: 0, error: 1, raw: 0 },
};

const fetchMock = vi.fn();

beforeEach(() => {
  fetchMock.mockReset();
  fetchMock.mockResolvedValue({
    ok: true,
    json: async () => sampleResult,
  });
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("LogViewer", () => {
  it("renders entries from the initial fetch", async () => {
    render(
      <LogViewer
        initialDates={[{ date: "2026-05-26", count: 2 }]}
        logDir="/tmp/logs"
      />
    );
    await waitFor(() =>
      expect(screen.getByText("hello world")).toBeInTheDocument()
    );
    expect(screen.getByText("boom")).toBeInTheDocument();
  });

  it("calls the entries API with the selected date", async () => {
    render(
      <LogViewer
        initialDates={[{ date: "2026-05-26", count: 2 }]}
        logDir="/tmp/logs"
      />
    );
    await waitFor(() =>
      expect(screen.getByText("hello world")).toBeInTheDocument()
    );
    const url = fetchMock.mock.calls[0][0] as string;
    expect(url).toContain("date=2026-05-26");
    expect(url).toContain("limit=100");
  });

  it("expands a row's detail panel when clicked", async () => {
    render(
      <LogViewer
        initialDates={[{ date: "2026-05-26", count: 2 }]}
        logDir="/tmp/logs"
      />
    );
    await waitFor(() =>
      expect(screen.getByText("hello world")).toBeInTheDocument()
    );
    fireEvent.click(screen.getByText("hello world"));
    await waitFor(() =>
      expect(screen.getByText(/"x": 1/)).toBeInTheDocument()
    );
  });

  it("shows the on-disk log dir in the footer", async () => {
    render(
      <LogViewer
        initialDates={[{ date: "2026-05-26", count: 2 }]}
        logDir="/tmp/logs"
      />
    );
    await waitFor(() =>
      expect(screen.getByText("hello world")).toBeInTheDocument()
    );
    expect(screen.getByText("/tmp/logs")).toBeInTheDocument();
  });
});
