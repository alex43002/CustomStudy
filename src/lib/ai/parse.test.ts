import { describe, it, expect } from "vitest";
import { extractJson, parseGenerationResult, parseReadingGuide } from "./parse";

describe("extractJson", () => {
  it("returns a plain JSON object unchanged", () => {
    expect(extractJson('{"a":1}', "object")).toBe('{"a":1}');
  });

  it("returns a plain JSON array unchanged", () => {
    expect(extractJson("[1,2,3]", "array")).toBe("[1,2,3]");
  });

  it("strips a ```json code fence", () => {
    const raw = '```json\n{"a":1}\n```';
    expect(JSON.parse(extractJson(raw, "object"))).toEqual({ a: 1 });
  });

  it("strips a bare ``` code fence", () => {
    const raw = '```\n[10,20]\n```';
    expect(JSON.parse(extractJson(raw, "array"))).toEqual([10, 20]);
  });

  it("extracts an object embedded in prose", () => {
    const raw = 'Here is the result: {"topics":[]} — hope that helps!';
    expect(JSON.parse(extractJson(raw, "object"))).toEqual({ topics: [] });
  });

  it("extracts an array embedded in prose", () => {
    const raw = "Sure thing: [1,2,3] done.";
    expect(JSON.parse(extractJson(raw, "array"))).toEqual([1, 2, 3]);
  });

  it("trims leading and trailing whitespace", () => {
    expect(extractJson('   {"a":1}   ', "object")).toBe('{"a":1}');
  });
});

describe("parseGenerationResult", () => {
  it("parses a valid generation result", () => {
    const raw = JSON.stringify({
      topics: [{ name: "T", subtopics: ["s"] }],
      questions: [
        {
          type: "flashcard",
          front: "Q",
          back: "A",
          options: null,
          topicName: "T",
          difficulty: 1,
        },
      ],
    });
    const result = parseGenerationResult(raw);
    expect(result.topics).toHaveLength(1);
    expect(result.questions).toHaveLength(1);
  });

  it("parses a result wrapped in a code fence", () => {
    const raw = '```json\n{"topics":[],"questions":[]}\n```';
    expect(parseGenerationResult(raw).topics).toEqual([]);
  });

  it("throws when topics array is missing", () => {
    expect(() => parseGenerationResult('{"questions":[]}')).toThrow();
  });

  it("throws when questions array is missing", () => {
    expect(() => parseGenerationResult('{"topics":[]}')).toThrow();
  });

  it("throws on non-JSON input", () => {
    expect(() => parseGenerationResult("not json at all")).toThrow();
  });
});

describe("parseReadingGuide", () => {
  const validGuide = {
    overview: "An overview of the material.",
    sections: [
      {
        heading: "First Section",
        summary: "What it covers.",
        explanation: "A paragraph.\n\nAnother paragraph.",
        keyTerms: [{ term: "Term", definition: "A definition." }],
        example: "A concrete example.",
      },
    ],
    keyTakeaways: ["Remember this."],
  };

  it("parses a valid reading guide", () => {
    const result = parseReadingGuide(JSON.stringify(validGuide));
    expect(result.overview).toBe("An overview of the material.");
    expect(result.sections).toHaveLength(1);
    expect(result.sections[0].keyTerms[0].term).toBe("Term");
    expect(result.keyTakeaways).toEqual(["Remember this."]);
  });

  it("parses a guide wrapped in a code fence", () => {
    const raw = "```json\n" + JSON.stringify(validGuide) + "\n```";
    expect(parseReadingGuide(raw).sections).toHaveLength(1);
  });

  it("defaults missing keyTerms and example on a section", () => {
    const raw = JSON.stringify({
      overview: "ov",
      sections: [{ heading: "H", summary: "s", explanation: "e" }],
      keyTakeaways: [],
    });
    const result = parseReadingGuide(raw);
    expect(result.sections[0].keyTerms).toEqual([]);
    expect(result.sections[0].example).toBe("");
  });

  it("throws when overview is missing", () => {
    expect(() =>
      parseReadingGuide('{"sections":[],"keyTakeaways":[]}')
    ).toThrow();
  });

  it("throws when sections array is missing", () => {
    expect(() => parseReadingGuide('{"overview":"ov"}')).toThrow();
  });

  it("throws on non-JSON input", () => {
    expect(() => parseReadingGuide("not json")).toThrow();
  });
});
