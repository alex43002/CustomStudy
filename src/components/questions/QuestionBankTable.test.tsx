// @vitest-environment jsdom
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { QuestionBankTable } from "./QuestionBankTable";
import { makeQuestion } from "@/test/factories";

function setup() {
  const onStar = vi.fn();
  const onHide = vi.fn();
  const onEdit = vi.fn();
  const onDelete = vi.fn();
  const questions = [
    makeQuestion({ id: "q1", front: "First question", type: "flashcard" }),
    makeQuestion({ id: "q2", front: "Second question", type: "mcq" }),
  ];
  render(
    <QuestionBankTable
      questions={questions}
      onStar={onStar}
      onHide={onHide}
      onEdit={onEdit}
      onDelete={onDelete}
    />
  );
  return { onStar, onHide, onEdit, onDelete, questions };
}

describe("QuestionBankTable", () => {
  it("renders a row for each question", () => {
    setup();
    expect(screen.getByText("First question")).toBeInTheDocument();
    expect(screen.getByText("Second question")).toBeInTheDocument();
  });

  it("shows an empty state when there are no questions", () => {
    render(
      <QuestionBankTable
        questions={[]}
        onStar={vi.fn()}
        onHide={vi.fn()}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
      />
    );
    expect(screen.getByText(/no questions match/i)).toBeInTheDocument();
  });

  it("fires onStar with the question when the star button is clicked", () => {
    const { onStar, questions } = setup();
    fireEvent.click(screen.getAllByLabelText("Star")[0]);
    expect(onStar).toHaveBeenCalledWith(questions[0]);
  });

  it("fires onHide when the hide button is clicked", () => {
    const { onHide, questions } = setup();
    fireEvent.click(screen.getAllByLabelText("Hide")[1]);
    expect(onHide).toHaveBeenCalledWith(questions[1]);
  });

  it("fires onEdit when the edit button is clicked", () => {
    const { onEdit, questions } = setup();
    fireEvent.click(screen.getAllByLabelText("Edit")[0]);
    expect(onEdit).toHaveBeenCalledWith(questions[0]);
  });

  it("fires onDelete when the delete button is clicked", () => {
    const { onDelete, questions } = setup();
    fireEvent.click(screen.getAllByLabelText("Delete")[1]);
    expect(onDelete).toHaveBeenCalledWith(questions[1]);
  });
});
