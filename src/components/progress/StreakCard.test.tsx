// @vitest-environment jsdom
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { StreakCard } from "./StreakCard";

describe("StreakCard", () => {
  it("renders the current streak in days", () => {
    render(<StreakCard current={5} best={9} />);
    expect(screen.getByText("5 days")).toBeInTheDocument();
  });

  it("uses the singular form for a one-day streak", () => {
    render(<StreakCard current={1} best={1} />);
    expect(screen.getByText("1 day")).toBeInTheDocument();
  });

  it("renders the best streak", () => {
    render(<StreakCard current={2} best={14} />);
    expect(screen.getByText("Best: 14")).toBeInTheDocument();
  });
});
