// @vitest-environment jsdom
import { describe, it, expect } from "vitest";
import { render } from "@testing-library/react";
import { ProgressRing } from "./ProgressRing";

describe("ProgressRing", () => {
  it("renders an svg with a track and a progress circle", () => {
    const { container } = render(<ProgressRing value={0.5} />);
    expect(container.querySelector("svg")).not.toBeNull();
    expect(container.querySelectorAll("circle")).toHaveLength(2);
  });

  it("uses a green stroke for high proficiency", () => {
    const { container } = render(<ProgressRing value={0.95} />);
    const circles = container.querySelectorAll("circle");
    expect(circles[1].getAttribute("stroke")).toBe("#22c55e");
  });

  it("uses a red stroke for low proficiency", () => {
    const { container } = render(<ProgressRing value={0.1} />);
    const circles = container.querySelectorAll("circle");
    expect(circles[1].getAttribute("stroke")).toBe("#ef4444");
  });
});
