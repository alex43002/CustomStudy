// @vitest-environment jsdom
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { ScoreGauge } from "./ScoreGauge";

describe("ScoreGauge", () => {
  it("shows the score value", () => {
    render(<ScoreGauge score={82} />);
    expect(screen.getByText("82")).toBeInTheDocument();
  });

  it("shows an A grade for a high score", () => {
    render(<ScoreGauge score={95} />);
    expect(screen.getByText("A")).toBeInTheDocument();
  });

  it("shows an F grade for a failing score", () => {
    render(<ScoreGauge score={40} />);
    expect(screen.getByText("F")).toBeInTheDocument();
  });

  it("clamps an out-of-range score to 100", () => {
    render(<ScoreGauge score={140} />);
    expect(screen.getByText("100")).toBeInTheDocument();
  });
});
