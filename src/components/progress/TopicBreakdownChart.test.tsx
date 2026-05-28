// @vitest-environment jsdom
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { TopicBreakdownChart } from "./TopicBreakdownChart";
import type { TopicAccuracy } from "@/types";

const topics: TopicAccuracy[] = [
  { topicName: "BGP", proficiency: 0.8, questionCount: 5 },
  { topicName: "Subnetting", proficiency: 0.3, questionCount: 3 },
];

describe("TopicBreakdownChart", () => {
  it("renders a row for each topic", () => {
    render(<TopicBreakdownChart data={topics} />);
    expect(screen.getByText("BGP")).toBeInTheDocument();
    expect(screen.getByText("Subnetting")).toBeInTheDocument();
  });

  it("shows the proficiency percentage and question count", () => {
    render(<TopicBreakdownChart data={topics} />);
    expect(screen.getByText("80% · 5Q")).toBeInTheDocument();
    expect(screen.getByText("30% · 3Q")).toBeInTheDocument();
  });

  it("shows an empty state when there are no topics", () => {
    render(<TopicBreakdownChart data={[]} />);
    expect(screen.getByText(/no topics to display/i)).toBeInTheDocument();
  });
});
