import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";
import path from "path";
import { extractTextFromPdf } from "./pdf";

const FIXTURE = path.join(process.cwd(), "src", "test", "fixtures", "sample.pdf");

describe("extractTextFromPdf", () => {
  it("extracts text content from a PDF buffer", async () => {
    const buffer = readFileSync(FIXTURE);
    const text = await extractTextFromPdf(buffer);
    expect(text).toContain("CustomStudy PDF regression test");
  });

  it("returns a trimmed string", async () => {
    const buffer = readFileSync(FIXTURE);
    const text = await extractTextFromPdf(buffer);
    expect(typeof text).toBe("string");
    expect(text).toBe(text.trim());
  });
});
