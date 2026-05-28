import type {
  GenerationResult,
  ReadingGuide,
  ReadingGuideSection,
  KeyTerm,
} from "@/types";

/** The reading-guide shape the model returns — server stamps the rest. */
export type ParsedReadingGuide = Omit<
  ReadingGuide,
  "generatedAt" | "sourceChars"
>;

/**
 * Extracts a JSON string from a raw model response.
 * Strips markdown code fences and trims to the outermost object/array delimiters.
 * Client-safe — no Anthropic SDK dependency.
 */
export function extractJson(raw: string, mode: "object" | "array"): string {
  let text = raw.trim();

  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fenced) {
    return fenced[1].trim();
  }

  const open = mode === "object" ? "{" : "[";
  const close = mode === "object" ? "}" : "]";
  const start = text.indexOf(open);
  const end = text.lastIndexOf(close);
  if (start !== -1 && end !== -1) {
    text = text.slice(start, end + 1);
  }

  return text;
}

/**
 * Extracts and parses a GenerationResult from Claude's raw output.
 */
export function parseGenerationResult(raw: string): GenerationResult {
  const parsed = JSON.parse(extractJson(raw, "object")) as GenerationResult;

  if (!Array.isArray(parsed.topics) || !Array.isArray(parsed.questions)) {
    throw new Error(
      "Invalid generation result: missing topics or questions arrays"
    );
  }

  return parsed;
}

/** Normalizes one raw section, defaulting any missing/malformed fields. */
function normalizeSection(raw: unknown): ReadingGuideSection {
  const s = (raw ?? {}) as Partial<ReadingGuideSection>;
  const keyTerms: KeyTerm[] = Array.isArray(s.keyTerms)
    ? s.keyTerms
        .map((t) => ({
          term: typeof t?.term === "string" ? t.term : "",
          definition: typeof t?.definition === "string" ? t.definition : "",
        }))
        .filter((t) => t.term.length > 0)
    : [];
  return {
    heading: typeof s.heading === "string" ? s.heading : "Untitled section",
    summary: typeof s.summary === "string" ? s.summary : "",
    explanation: typeof s.explanation === "string" ? s.explanation : "",
    keyTerms,
    example: typeof s.example === "string" ? s.example : "",
  };
}

/**
 * Strips any accidental markdown wrappers from a free-form prose response
 * (the explanation prompt asks for plain text, but a model occasionally
 * still wraps its reply in a code fence). Returns the trimmed prose.
 */
export function parseExplanation(raw: string): string {
  let text = raw.trim();
  // If the model wrapped the explanation in a code fence anyway, strip it.
  const fenced = text.match(/^```(?:\w+)?\s*([\s\S]*?)```\s*$/);
  if (fenced) {
    text = fenced[1].trim();
  }
  return text;
}

/**
 * Extracts and parses a reading guide from Claude's raw output.
 * `generatedAt` and `sourceChars` are stamped by the caller, not the model.
 */
export function parseReadingGuide(raw: string): ParsedReadingGuide {
  const parsed = JSON.parse(extractJson(raw, "object")) as Partial<ReadingGuide>;

  if (typeof parsed.overview !== "string" || !Array.isArray(parsed.sections)) {
    throw new Error(
      "Invalid reading guide: missing overview string or sections array"
    );
  }

  return {
    overview: parsed.overview,
    sections: parsed.sections.map(normalizeSection),
    keyTakeaways: Array.isArray(parsed.keyTakeaways)
      ? parsed.keyTakeaways.filter((t): t is string => typeof t === "string")
      : [],
  };
}
