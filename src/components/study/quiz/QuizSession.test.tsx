// @vitest-environment jsdom
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";

// Render Framer Motion components as plain elements so question transitions
// (AnimatePresence mode="wait") resolve synchronously in jsdom.
vi.mock("framer-motion", async () => {
  const React = await import("react");
  const cache: Record<string, unknown> = {};
  const passthrough = (tag: string) =>
    React.forwardRef(function MotionMock(
      props: Record<string, unknown>,
      ref: unknown
    ) {
      const {
        initial,
        animate,
        exit,
        transition,
        whileHover,
        whileTap,
        whileInView,
        layout,
        layoutId,
        variants,
        ...rest
      } = props;
      void initial;
      void animate;
      void exit;
      void transition;
      void whileHover;
      void whileTap;
      void whileInView;
      void layout;
      void layoutId;
      void variants;
      return React.createElement(tag, { ...rest, ref });
    });
  const motion = new Proxy(
    {},
    {
      get: (_t, tag: string) => {
        if (!cache[tag]) cache[tag] = passthrough(tag);
        return cache[tag];
      },
    }
  );
  return {
    motion,
    AnimatePresence: ({ children }: { children: React.ReactNode }) => children,
    MotionGlobalConfig: { skipAnimations: true },
  };
});

import { QuizSession } from "./QuizSession";
import { makeQuestion } from "@/test/factories";

const questions = [
  makeQuestion({
    id: "q1",
    type: "mcq",
    front: "First question?",
    back: "A1",
    options: ["A1", "B1", "C1", "D1"],
  }),
  makeQuestion({
    id: "q2",
    type: "mcq",
    front: "Second question?",
    back: "A2",
    options: ["A2", "B2", "C2", "D2"],
  }),
];

describe("QuizSession", () => {
  it("renders the first question and its options", () => {
    render(<QuizSession questions={questions} onComplete={vi.fn()} />);
    expect(screen.getByText("First question?")).toBeInTheDocument();
    expect(screen.getByText("B1")).toBeInTheDocument();
  });

  it("reveals the Next button only after an option is chosen", () => {
    render(<QuizSession questions={questions} onComplete={vi.fn()} />);
    expect(screen.queryByText("Next Question")).not.toBeInTheDocument();
    fireEvent.click(screen.getByText("B1"));
    expect(screen.getByText("Next Question")).toBeInTheDocument();
  });

  it("advances through questions and completes with one answer per question", () => {
    const onComplete = vi.fn();
    render(<QuizSession questions={questions} onComplete={onComplete} />);

    // Q1 — choose a wrong option
    fireEvent.click(screen.getByText("B1"));
    fireEvent.click(screen.getByText("Next Question"));

    // Q2 — choose the correct option
    expect(screen.getByText("Second question?")).toBeInTheDocument();
    fireEvent.click(screen.getByText("A2"));
    fireEvent.click(screen.getByText("See Results"));

    expect(onComplete).toHaveBeenCalledOnce();
    const answers = onComplete.mock.calls[0][0];
    expect(answers).toHaveLength(2);
    expect(answers[0]).toMatchObject({ questionId: "q1", isCorrect: false });
    expect(answers[1]).toMatchObject({ questionId: "q2", isCorrect: true });
  });

  it("locks the options once an answer is selected", () => {
    const onComplete = vi.fn();
    render(<QuizSession questions={questions} onComplete={onComplete} />);
    fireEvent.click(screen.getByText("A1")); // correct
    fireEvent.click(screen.getByText("C1")); // ignored — already answered
    fireEvent.click(screen.getByText("Next Question"));
    fireEvent.click(screen.getByText("A2"));
    fireEvent.click(screen.getByText("See Results"));

    const answers = onComplete.mock.calls[0][0];
    expect(answers[0]).toMatchObject({ questionId: "q1", userAnswer: "A1" });
  });
});
