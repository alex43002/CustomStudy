import { describe, it, expect, vi, beforeEach } from "vitest";
import type { GradeRequest } from "@/types";

const { createMock } = vi.hoisted(() => ({ createMock: vi.fn() }));

vi.mock("./client", () => ({
  getAnthropicClient: () => ({ messages: { create: createMock } }),
}));

import { gradeAnswers } from "./grade";

const sampleAnswers: GradeRequest[] = [
  {
    questionIndex: 0,
    question: "What port does BGP use?",
    modelAnswer: "TCP port 179",
    studentAnswer: "Port 179",
  },
];

function mockResponse(text: string, stopReason: string = "end_turn") {
  createMock.mockResolvedValue({
    content: [{ type: "text", text }],
    stop_reason: stopReason,
    usage: {
      input_tokens: 10,
      output_tokens: 20,
      cache_creation_input_tokens: 5,
      cache_read_input_tokens: 0,
    },
  });
}

describe("gradeAnswers", () => {
  beforeEach(() => {
    createMock.mockReset();
  });

  it("returns an empty array without calling the API for empty input", async () => {
    const result = await gradeAnswers([]);
    expect(result).toEqual([]);
    expect(createMock).not.toHaveBeenCalled();
  });

  it("builds a per-criterion breakdown and sums it to the total score", async () => {
    mockResponse(
      '[{"questionIndex":0,"accuracy":34,"completeness":22,"terminology":20,"depth":7,"feedback":"Solid answer."}]'
    );
    const result = await gradeAnswers(sampleAnswers);
    expect(result).toHaveLength(1);
    expect(result[0].criteria.map((c) => c.name)).toEqual([
      "Accuracy",
      "Completeness",
      "Terminology",
      "Depth",
    ]);
    expect(result[0].criteria.map((c) => c.points)).toEqual([34, 22, 20, 7]);
    expect(result[0].score).toBe(83); // 34+22+20+7
    expect(result[0].isCorrect).toBe(true);
  });

  it("marks an answer below 70 as incorrect", async () => {
    mockResponse(
      '[{"questionIndex":0,"accuracy":20,"completeness":10,"terminology":10,"depth":2,"feedback":"Partial."}]'
    );
    const result = await gradeAnswers(sampleAnswers);
    expect(result[0].score).toBe(42);
    expect(result[0].isCorrect).toBe(false);
  });

  it("clamps a criterion that exceeds its cap", async () => {
    mockResponse(
      '[{"questionIndex":0,"accuracy":999,"completeness":30,"terminology":20,"depth":10,"feedback":"x"}]'
    );
    const result = await gradeAnswers(sampleAnswers);
    expect(result[0].criteria[0].points).toBe(40); // accuracy capped at 40
    expect(result[0].score).toBe(100);
  });

  it("treats a missing criterion as zero", async () => {
    mockResponse('[{"questionIndex":0,"accuracy":40,"feedback":"x"}]');
    const result = await gradeAnswers(sampleAnswers);
    expect(result[0].criteria.map((c) => c.points)).toEqual([40, 0, 0, 0]);
    expect(result[0].score).toBe(40);
  });

  it("parses a grading response wrapped in a markdown code fence", async () => {
    mockResponse(
      '```json\n[{"questionIndex":0,"accuracy":10,"completeness":10,"terminology":5,"depth":2,"feedback":"Partial."}]\n```'
    );
    const result = await gradeAnswers(sampleAnswers);
    expect(result[0].score).toBe(27);
  });

  it("sends the grading rubric as a cached system block", async () => {
    mockResponse(
      '[{"questionIndex":0,"accuracy":40,"completeness":30,"terminology":20,"depth":10,"feedback":"x"}]'
    );
    await gradeAnswers(sampleAnswers);

    const params = createMock.mock.calls[0][0];
    expect(params.model).toBe("claude-sonnet-4-6");
    expect(params.system[0].cache_control).toEqual({ type: "ephemeral" });
    expect(params.system[0].text).toContain("grader");
  });

  it("throws a clear error when the response is truncated at max_tokens", async () => {
    mockResponse('[{"questionIndex":0,"accuracy":40', "max_tokens");
    await expect(gradeAnswers(sampleAnswers)).rejects.toThrow(/token limit/i);
  });

  it("throws a clear error when the response cannot be parsed", async () => {
    mockResponse("this is not json at all");
    await expect(gradeAnswers(sampleAnswers)).rejects.toThrow(/could not be parsed/i);
  });

  it("invokes the onUsage callback with the post-call cost", async () => {
    mockResponse(
      '[{"questionIndex":0,"accuracy":40,"completeness":30,"terminology":20,"depth":10,"feedback":"x"}]'
    );
    const onUsage = vi.fn();
    await gradeAnswers(sampleAnswers, { onUsage });

    expect(onUsage).toHaveBeenCalledTimes(1);
    const usage = onUsage.mock.calls[0][0];
    expect(usage.inputTokens).toBe(10);
    expect(usage.outputTokens).toBe(20);
    expect(usage.cacheWriteTokens).toBe(5);
    expect(usage.costUsd).toBeGreaterThan(0);
  });
});
