// @vitest-environment jsdom
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { CostConfirmDialog } from "./CostConfirmDialog";
import type { CostEstimate } from "@/lib/pricing";

const estimate: CostEstimate = {
  inputTokens: 5000,
  outputTokens: 3000,
  cost: 0.0623,
  low: 0.0421,
  high: 0.0778,
};

describe("CostConfirmDialog", () => {
  it("renders title, description, and the best-guess cost when open", () => {
    render(
      <CostConfirmDialog
        open={true}
        onOpenChange={() => {}}
        title="Generate Study Set"
        description="Claude will generate questions from your material."
        estimate={estimate}
        confirmLabel="Generate"
        onConfirm={() => {}}
      />
    );
    expect(screen.getByText("Generate Study Set")).toBeInTheDocument();
    expect(
      screen.getByText(/Claude will generate questions/)
    ).toBeInTheDocument();
    expect(screen.getByText(/\$0\.06/)).toBeInTheDocument();
  });

  it("invokes onConfirm and closes when the action button is clicked", () => {
    const onConfirm = vi.fn();
    const onOpenChange = vi.fn();
    render(
      <CostConfirmDialog
        open={true}
        onOpenChange={onOpenChange}
        title="t"
        description="d"
        estimate={estimate}
        confirmLabel="Generate"
        onConfirm={onConfirm}
      />
    );
    fireEvent.click(screen.getByRole("button", { name: "Generate" }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("closes without confirming when Cancel is clicked", () => {
    const onConfirm = vi.fn();
    const onOpenChange = vi.fn();
    render(
      <CostConfirmDialog
        open={true}
        onOpenChange={onOpenChange}
        title="t"
        description="d"
        estimate={estimate}
        confirmLabel="Generate"
        onConfirm={onConfirm}
      />
    );
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onConfirm).not.toHaveBeenCalled();
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("does not render its content when closed", () => {
    render(
      <CostConfirmDialog
        open={false}
        onOpenChange={() => {}}
        title="Hidden Title"
        description="d"
        estimate={estimate}
        confirmLabel="Generate"
        onConfirm={() => {}}
      />
    );
    expect(screen.queryByText("Hidden Title")).not.toBeInTheDocument();
  });
});
