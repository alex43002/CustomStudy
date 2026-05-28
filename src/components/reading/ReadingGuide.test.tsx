// @vitest-environment jsdom
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { ReadingGuide } from "./ReadingGuide";
import type { ReadingGuide as ReadingGuideType } from "@/types";

const guide: ReadingGuideType = {
  overview: "A short overview of computer networking.",
  sections: [
    {
      heading: "How Addresses Work",
      summary: "Devices need unique identities.",
      explanation: "First paragraph.\n\nSecond paragraph.",
      keyTerms: [{ term: "IP address", definition: "A numeric label." }],
      example: "Like a postal address on an envelope.",
    },
    {
      heading: "How Routing Works",
      summary: "Data hops between networks.",
      explanation: "Routers forward packets.",
      keyTerms: [],
      example: "",
    },
  ],
  keyTakeaways: ["Every device needs a unique address."],
  generatedAt: Date.now(),
  sourceChars: 500,
};

describe("ReadingGuide", () => {
  it("renders the overview", () => {
    render(<ReadingGuide guide={guide} />);
    expect(
      screen.getByText(/short overview of computer networking/i)
    ).toBeInTheDocument();
  });

  it("renders every section heading", () => {
    render(<ReadingGuide guide={guide} />);
    expect(screen.getByText("How Addresses Work")).toBeInTheDocument();
    expect(screen.getByText("How Routing Works")).toBeInTheDocument();
  });

  it("renders a section's key terms", () => {
    render(<ReadingGuide guide={guide} />);
    expect(screen.getByText("IP address")).toBeInTheDocument();
  });

  it("renders the key takeaways", () => {
    render(<ReadingGuide guide={guide} />);
    expect(
      screen.getByText("Every device needs a unique address.")
    ).toBeInTheDocument();
  });

  it("shows a table of contents when there is more than one section", () => {
    render(<ReadingGuide guide={guide} />);
    expect(screen.getByText("In this guide")).toBeInTheDocument();
  });
});
