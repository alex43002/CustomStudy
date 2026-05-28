// @vitest-environment jsdom
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { SessionConfig } from "./SessionConfig";

const maxCounts = { flashcard: 40, mcq: 30, freeResponse: 30, total: 100 };

describe("SessionConfig", () => {
  it("renders the default question count", () => {
    render(<SessionConfig mode="mcq" maxCounts={maxCounts} onStart={vi.fn()} />);
    expect(screen.getByText("10")).toBeInTheDocument();
  });

  it("starts a session with the selected count", () => {
    const onStart = vi.fn();
    render(<SessionConfig mode="mcq" maxCounts={maxCounts} onStart={onStart} />);
    fireEvent.click(screen.getByRole("button", { name: /start session/i }));
    expect(onStart).toHaveBeenCalledWith(10);
  });

  it("updates the count when the slider changes", () => {
    const onStart = vi.fn();
    const { container } = render(
      <SessionConfig mode="mcq" maxCounts={maxCounts} onStart={onStart} />
    );
    const slider = container.querySelector(
      'input[type="range"]'
    ) as HTMLInputElement;
    fireEvent.change(slider, { target: { value: "20" } });

    expect(screen.getByText("20")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /start session/i }));
    expect(onStart).toHaveBeenCalledWith(20);
  });

  it("caps the MCQ slider at the 25-question limit", () => {
    const { container } = render(
      <SessionConfig mode="mcq" maxCounts={maxCounts} onStart={vi.fn()} />
    );
    const slider = container.querySelector(
      'input[type="range"]'
    ) as HTMLInputElement;
    expect(Number(slider.max)).toBe(25);
  });

  it("allows single-step changes via the +/- buttons", () => {
    const onStart = vi.fn();
    render(<SessionConfig mode="mcq" maxCounts={maxCounts} onStart={onStart} />);

    fireEvent.click(screen.getByLabelText("Increase question count"));
    expect(screen.getByText("11")).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText("Decrease question count"));
    fireEvent.click(screen.getByLabelText("Decrease question count"));
    expect(screen.getByText("9")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /start session/i }));
    expect(onStart).toHaveBeenCalledWith(9);
  });

  it("uses a single-step slider", () => {
    const { container } = render(
      <SessionConfig mode="mcq" maxCounts={maxCounts} onStart={vi.fn()} />
    );
    const slider = container.querySelector(
      'input[type="range"]'
    ) as HTMLInputElement;
    expect(Number(slider.step)).toBe(1);
    expect(Number(slider.min)).toBe(1);
  });

  it("disables Start and hides the stepper when the per-type pool is empty", () => {
    const onStart = vi.fn();
    const emptyMcq = { flashcard: 20, mcq: 0, freeResponse: 20, total: 40 };
    render(<SessionConfig mode="mcq" maxCounts={emptyMcq} onStart={onStart} />);

    expect(
      screen.getByText(/No questions of this type yet/i)
    ).toBeInTheDocument();
    expect(
      screen.queryByLabelText("Increase question count")
    ).not.toBeInTheDocument();
    expect(
      screen.queryByLabelText("Decrease question count")
    ).not.toBeInTheDocument();

    const start = screen.getByRole("button", { name: /start session/i });
    expect(start).toBeDisabled();
    fireEvent.click(start);
    expect(onStart).not.toHaveBeenCalled();
  });

  it("disables Start for adaptive mode when the total pool is empty", () => {
    const onStart = vi.fn();
    const empty = { flashcard: 0, mcq: 0, freeResponse: 0, total: 0 };
    render(
      <SessionConfig mode="adaptive" maxCounts={empty} onStart={onStart} />
    );

    expect(
      screen.getByRole("button", { name: /start session/i })
    ).toBeDisabled();
    expect(
      screen.getByText(/No questions of this type yet/i)
    ).toBeInTheDocument();
  });
});
