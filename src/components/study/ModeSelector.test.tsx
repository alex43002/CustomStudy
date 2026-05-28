// @vitest-environment jsdom
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { ModeSelector } from "./ModeSelector";

const FULL = { flashcard: 10, mcq: 8, freeResponse: 4 };
const ONLY_FLASHCARDS = { flashcard: 10, mcq: 0, freeResponse: 0 };
const NOTHING = { flashcard: 0, mcq: 0, freeResponse: 0 };

describe("ModeSelector", () => {
  it("fires onSelect for a mode with questions", () => {
    const onSelect = vi.fn();
    render(
      <ModeSelector
        selected={null}
        onSelect={onSelect}
        questionCounts={FULL}
      />
    );
    fireEvent.click(screen.getByRole("button", { name: /Flashcards/i }));
    expect(onSelect).toHaveBeenCalledWith("flashcard");
  });

  it("disables a mode whose per-type count is zero", () => {
    const onSelect = vi.fn();
    render(
      <ModeSelector
        selected={null}
        onSelect={onSelect}
        questionCounts={ONLY_FLASHCARDS}
      />
    );
    const mcqButton = screen.getByRole("button", { name: /Multiple Choice/i });
    expect(mcqButton).toBeDisabled();
    fireEvent.click(mcqButton);
    expect(onSelect).not.toHaveBeenCalled();
  });

  it("disables Adaptive only when every per-type count is zero", () => {
    const onSelect = vi.fn();
    const { rerender } = render(
      <ModeSelector
        selected={null}
        onSelect={onSelect}
        questionCounts={ONLY_FLASHCARDS}
      />
    );
    // Flashcards present → Adaptive is enabled because the sum is non-zero.
    expect(
      screen.getByRole("button", { name: /Adaptive/i })
    ).not.toBeDisabled();

    rerender(
      <ModeSelector
        selected={null}
        onSelect={onSelect}
        questionCounts={NOTHING}
      />
    );
    expect(screen.getByRole("button", { name: /Adaptive/i })).toBeDisabled();
  });

  it("swaps the caption to the empty-state copy for a zero-count mode", () => {
    render(
      <ModeSelector
        selected={null}
        onSelect={() => {}}
        questionCounts={ONLY_FLASHCARDS}
      />
    );
    // At least one empty mode renders the empty-state caption.
    const emptyCaptions = screen.getAllByText(
      /No questions yet — generate or add some/i
    );
    expect(emptyCaptions.length).toBeGreaterThan(0);
    // The non-empty Flashcards mode still shows its count caption.
    expect(screen.getByText(/10 questions · All cards/i)).toBeInTheDocument();
  });
});
