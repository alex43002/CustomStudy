import { describe, it, expect, vi, beforeEach } from "vitest";
import type { GenerateQuestionsOptions } from "./generate";

const { createMock } = vi.hoisted(() => ({ createMock: vi.fn() }));

vi.mock("./client", () => ({
  getAnthropicClient: () => ({ messages: { create: createMock } }),
}));

import { generateQuestions } from "./generate";

const options: GenerateQuestionsOptions = {
  sourceText: "Networking fundamentals: routing, switching, and addressing.",
  counts: { flashcard: 2, mcq: 2, freeResponse: 1 },
};

const VALID_RESULT = {
  topics: [{ name: "Routing", subtopics: ["BGP"] }],
  questions: [
    {
      type: "flashcard",
      front: "What port does BGP use?",
      back: "179",
      options: null,
      topicName: "Routing",
      difficulty: 1,
    },
  ],
};

interface MockUsage {
  input_tokens?: number;
  output_tokens?: number;
  cache_creation_input_tokens?: number;
  cache_read_input_tokens?: number;
}

/** Sets the same response for every call (use mockOnce* for sequenced rounds). */
function mockResponse(
  text: string,
  stopReason: string = "end_turn",
  usage: MockUsage = {}
) {
  createMock.mockResolvedValue({
    content: [{ type: "text", text }],
    stop_reason: stopReason,
    usage: {
      input_tokens: usage.input_tokens ?? 100,
      output_tokens: usage.output_tokens ?? 200,
      cache_creation_input_tokens: usage.cache_creation_input_tokens ?? 0,
      cache_read_input_tokens: usage.cache_read_input_tokens ?? 0,
    },
  });
}

/** Builds a single mock response payload for `.mockResolvedValueOnce(...)`. */
function makeResponse(text: string, usage: MockUsage = {}) {
  return {
    content: [{ type: "text", text }],
    stop_reason: "end_turn",
    usage: {
      input_tokens: usage.input_tokens ?? 100,
      output_tokens: usage.output_tokens ?? 200,
      cache_creation_input_tokens: usage.cache_creation_input_tokens ?? 0,
      cache_read_input_tokens: usage.cache_read_input_tokens ?? 0,
    },
  };
}

interface FlashcardSpec {
  front: string;
  back?: string;
  topicName?: string;
}

function flashcardBatch(specs: FlashcardSpec[]) {
  return {
    topics: [{ name: "Routing", subtopics: ["BGP"] }],
    questions: specs.map((s) => ({
      type: "flashcard",
      front: s.front,
      back: s.back ?? "answer",
      options: null,
      topicName: s.topicName ?? "Routing",
      difficulty: 1,
    })),
  };
}

describe("generateQuestions", () => {
  beforeEach(() => {
    createMock.mockReset();
  });

  it("parses a valid generation response", async () => {
    mockResponse(JSON.stringify(VALID_RESULT));
    const result = await generateQuestions(options);
    expect(result.topics).toHaveLength(1);
    expect(result.questions.length).toBeGreaterThan(0);
    expect(result.questions[0].front).toContain("BGP");
  });

  it("sends the generation prompt as a cached system block", async () => {
    mockResponse(JSON.stringify(VALID_RESULT));
    await generateQuestions(options);

    const params = createMock.mock.calls[0][0];
    expect(params.model).toBe("claude-sonnet-4-6");
    expect(params.max_tokens).toBeGreaterThanOrEqual(16_000);
    expect(params.system[0].cache_control).toEqual({ type: "ephemeral" });
  });

  it("throws a clear error when the response is truncated at max_tokens", async () => {
    mockResponse('{"topics":[],"questions":[{"type":"flash', "max_tokens");
    await expect(generateQuestions(options)).rejects.toThrow(/token limit/i);
  });

  it("throws a clear error when the response cannot be parsed", async () => {
    mockResponse("Sorry, I cannot help with that.");
    await expect(generateQuestions(options)).rejects.toThrow(/could not be parsed/i);
  });

  it("surfaces an API failure as a clear error", async () => {
    createMock.mockRejectedValue(new Error("503 overloaded"));
    await expect(generateQuestions(options)).rejects.toThrow(/AI request failed/i);
  });

  it("invokes the onUsage callback with non-zero token counts and cost", async () => {
    mockResponse(JSON.stringify(VALID_RESULT));
    const onUsage = vi.fn();
    // Ask for exactly what the mock returns (1 flashcard) so no retry fires.
    await generateQuestions({
      ...options,
      counts: { flashcard: 1, mcq: 0, freeResponse: 0 },
      onUsage,
    });

    expect(onUsage).toHaveBeenCalledTimes(1);
    const usage = onUsage.mock.calls[0][0];
    expect(usage.inputTokens).toBe(100);
    expect(usage.outputTokens).toBe(200);
    expect(usage.costUsd).toBeGreaterThan(0);
  });

  // --- Top-up loop (Feature 5) ---------------------------------------------

  it("retries when fewer than requested are returned, topping up the shortfall", async () => {
    createMock
      .mockResolvedValueOnce(makeResponse(JSON.stringify(flashcardBatch([{ front: "Q1" }]))))
      .mockResolvedValueOnce(makeResponse(JSON.stringify(flashcardBatch([{ front: "Q2" }]))));

    const result = await generateQuestions({
      sourceText: "x",
      counts: { flashcard: 2, mcq: 0, freeResponse: 0 },
    });

    expect(createMock).toHaveBeenCalledTimes(2);
    expect(result.questions.map((q) => q.front)).toEqual(["Q1", "Q2"]);
    expect(result.incomplete).toBe(false);
  });

  it("the retry round embeds previously-kept fronts in the avoid list", async () => {
    createMock
      .mockResolvedValueOnce(makeResponse(JSON.stringify(flashcardBatch([{ front: "Q1" }]))))
      .mockResolvedValueOnce(makeResponse(JSON.stringify(flashcardBatch([{ front: "Q2" }]))));

    await generateQuestions({
      sourceText: "x",
      counts: { flashcard: 2, mcq: 0, freeResponse: 0 },
      avoidQuestions: ["existing front"],
    });

    expect(createMock).toHaveBeenCalledTimes(2);
    const round2Body = createMock.mock.calls[1][0].messages[0].content as string;
    expect(round2Body).toContain("existing front");
    expect(round2Body).toContain("Q1");
  });

  it("filters duplicates of avoidQuestions and tops up the shortfall", async () => {
    // Round 1 returns one duplicate + one new question.
    createMock
      .mockResolvedValueOnce(
        makeResponse(
          JSON.stringify(flashcardBatch([{ front: "Duplicate" }, { front: "New A" }]))
        )
      )
      .mockResolvedValueOnce(
        makeResponse(JSON.stringify(flashcardBatch([{ front: "New B" }])))
      );

    const result = await generateQuestions({
      sourceText: "x",
      counts: { flashcard: 2, mcq: 0, freeResponse: 0 },
      avoidQuestions: ["Duplicate"],
    });

    expect(result.questions.map((q) => q.front)).toEqual(["New A", "New B"]);
    expect(result.incomplete).toBe(false);
  });

  it("returns incomplete: true when retries can't reach the requested count", async () => {
    // Every attempt returns the same duplicate flashcard.
    mockResponse(
      JSON.stringify(flashcardBatch([{ front: "Always the same question" }]))
    );

    const result = await generateQuestions({
      sourceText: "x",
      counts: { flashcard: 5, mcq: 0, freeResponse: 0 },
    });

    // First attempt kept 1; remaining attempts produced duplicates.
    expect(createMock).toHaveBeenCalledTimes(3);
    expect(result.incomplete).toBe(true);
    expect(result.questions).toHaveLength(1);
  });

  it("invokes onUsage once with summed tokens across all attempts", async () => {
    mockResponse(
      JSON.stringify(flashcardBatch([{ front: "Dupe" }])),
      "end_turn",
      { input_tokens: 50, output_tokens: 100 }
    );

    const onUsage = vi.fn();
    await generateQuestions({
      sourceText: "x",
      counts: { flashcard: 5, mcq: 0, freeResponse: 0 },
      onUsage,
    });

    expect(onUsage).toHaveBeenCalledTimes(1);
    const usage = onUsage.mock.calls[0][0];
    expect(usage.inputTokens).toBe(150); // 3 attempts × 50
    expect(usage.outputTokens).toBe(300); // 3 attempts × 100
  });

  it("does not overfill a type when the model returns extras", async () => {
    // First call returns 3 flashcards when only 2 were asked.
    mockResponse(
      JSON.stringify(
        flashcardBatch([{ front: "Q1" }, { front: "Q2" }, { front: "Q3" }])
      )
    );

    const result = await generateQuestions({
      sourceText: "x",
      counts: { flashcard: 2, mcq: 0, freeResponse: 0 },
    });

    expect(result.questions).toHaveLength(2);
    expect(result.questions.map((q) => q.front)).toEqual(["Q1", "Q2"]);
    expect(result.incomplete).toBe(false);
  });
});
