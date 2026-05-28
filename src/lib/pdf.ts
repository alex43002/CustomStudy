const MAX_CHARS = 50_000;

/**
 * Extracts plain text from a PDF buffer using pdf-parse v2's PDFParse class.
 * The text is capped at MAX_CHARS so downstream AI generation stays bounded.
 */
export async function extractTextFromPdf(buffer: Buffer): Promise<string> {
  const { PDFParse } = await import("pdf-parse");
  const parser = new PDFParse({ data: new Uint8Array(buffer) });

  try {
    // pageJoiner overrides pdf-parse's default "-- N of M --" page markers,
    // which would otherwise become noise in the AI generation prompt.
    const { text } = await parser.getText({ pageJoiner: "\n\n" });
    let trimmed = text.trim();

    if (trimmed.length > MAX_CHARS) {
      trimmed =
        trimmed.slice(0, MAX_CHARS) +
        "\n\n[Content truncated at 50,000 characters]";
    }

    return trimmed;
  } finally {
    await parser.destroy();
  }
}
