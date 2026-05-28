// @vitest-environment jsdom
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { CriteriaBreakdown } from "./CriteriaBreakdown";
import type { CriterionScore } from "@/types";

const criteria: CriterionScore[] = [
  { name: "Accuracy", points: 34, max: 40 },
  { name: "Completeness", points: 15, max: 30 },
  { name: "Terminology", points: 20, max: 20 },
  { name: "Depth", points: 3, max: 10 },
];

describe("CriteriaBreakdown", () => {
  it("renders a labelled row for each criterion", () => {
    render(<CriteriaBreakdown criteria={criteria} />);
    expect(screen.getByText("Accuracy")).toBeInTheDocument();
    expect(screen.getByText("Depth")).toBeInTheDocument();
  });

  it("shows points earned out of the maximum", () => {
    render(<CriteriaBreakdown criteria={criteria} />);
    expect(screen.getByText("34 / 40")).toBeInTheDocument();
    expect(screen.getByText("3 / 10")).toBeInTheDocument();
  });

  it("renders nothing for an empty breakdown", () => {
    const { container } = render(<CriteriaBreakdown criteria={[]} />);
    expect(container).toBeEmptyDOMElement();
  });
});
