import { describe, it, expect } from "vitest";
import {
  PRICING,
  usageFromAnthropic,
  formatUsd,
  estimateTokensFromText,
  estimateGenerationCost,
  estimateGradingCost,
  estimateReadingGuideCost,
} from "./pricing";

describe("usageFromAnthropic", () => {
  it("computes cost from the four token buckets at the published rates", () => {
    const usage = usageFromAnthropic({
      input_tokens: 1_000_000,
      output_tokens: 1_000_000,
      cache_creation_input_tokens: 1_000_000,
      cache_read_input_tokens: 1_000_000,
    });
    // 1M tokens of each bucket → exactly the sum of the per-MTok rates.
    const expected =
      PRICING.inputPerMTok +
      PRICING.outputPerMTok +
      PRICING.cacheWritePerMTok +
      PRICING.cacheReadPerMTok;
    expect(usage.costUsd).toBeCloseTo(expected, 6);
    expect(usage.inputTokens).toBe(1_000_000);
    expect(usage.cacheReadTokens).toBe(1_000_000);
  });

  it("treats missing cache fields as zero", () => {
    const usage = usageFromAnthropic({
      input_tokens: 1000,
      output_tokens: 500,
    });
    expect(usage.cacheWriteTokens).toBe(0);
    expect(usage.cacheReadTokens).toBe(0);
  });

  it("prices cache reads about 10x cheaper than fresh input", () => {
    const fresh = usageFromAnthropic({
      input_tokens: 100_000,
      output_tokens: 0,
    });
    const cached = usageFromAnthropic({
      input_tokens: 0,
      output_tokens: 0,
      cache_read_input_tokens: 100_000,
    });
    expect(cached.costUsd).toBeLessThan(fresh.costUsd);
    expect(fresh.costUsd / cached.costUsd).toBeCloseTo(
      PRICING.inputPerMTok / PRICING.cacheReadPerMTok,
      4
    );
  });
});

describe("formatUsd", () => {
  it("shows three decimals for sub-cent amounts", () => {
    expect(formatUsd(0.004)).toBe("$0.004");
    expect(formatUsd(0.009)).toBe("$0.009");
  });

  it("shows two decimals for amounts of one cent or more", () => {
    expect(formatUsd(0.041)).toBe("$0.04");
    expect(formatUsd(1.23)).toBe("$1.23");
  });

  it("handles zero and non-finite inputs without crashing", () => {
    expect(formatUsd(0)).toBe("$0.00");
    expect(formatUsd(NaN)).toBe("$0.00");
    expect(formatUsd(-1)).toBe("$0.00");
  });
});

describe("estimateTokensFromText", () => {
  it("approximates 4 chars per token", () => {
    expect(estimateTokensFromText("aaaa")).toBe(1);
    expect(estimateTokensFromText("a".repeat(400))).toBe(100);
  });
});

describe("estimateGenerationCost", () => {
  it("returns a low/cost/high range with low ≤ cost ≤ high", () => {
    const est = estimateGenerationCost({
      sourceText: "x".repeat(2000),
      counts: { flashcard: 5, mcq: 5, freeResponse: 3 },
    });
    expect(est.low).toBeGreaterThan(0);
    expect(est.cost).toBeGreaterThanOrEqual(est.low);
    expect(est.high).toBeGreaterThan(est.cost);
  });

  it("scales output tokens with question count", () => {
    const small = estimateGenerationCost({
      sourceText: "x".repeat(2000),
      counts: { flashcard: 5, mcq: 5, freeResponse: 3 },
    });
    const large = estimateGenerationCost({
      sourceText: "x".repeat(2000),
      counts: { flashcard: 20, mcq: 20, freeResponse: 10 },
    });
    expect(large.outputTokens).toBeGreaterThan(small.outputTokens);
    expect(large.cost).toBeGreaterThan(small.cost);
  });

  it("adds tokens for the avoid-questions list when expanding", () => {
    const base = estimateGenerationCost({
      sourceText: "x".repeat(1000),
      counts: { flashcard: 1, mcq: 1, freeResponse: 1 },
    });
    const withAvoid = estimateGenerationCost({
      sourceText: "x".repeat(1000),
      counts: { flashcard: 1, mcq: 1, freeResponse: 1 },
      avoidQuestions: Array.from({ length: 20 }, () => "x".repeat(200)),
    });
    expect(withAvoid.inputTokens).toBeGreaterThan(base.inputTokens);
  });
});

describe("estimateGradingCost", () => {
  it("scales output tokens linearly with answer count", () => {
    const one = estimateGradingCost({
      answerCount: 1,
      totalQuestionChars: 100,
      totalModelAnswerChars: 200,
      totalStudentAnswerChars: 200,
    });
    const ten = estimateGradingCost({
      answerCount: 10,
      totalQuestionChars: 1000,
      totalModelAnswerChars: 2000,
      totalStudentAnswerChars: 2000,
    });
    expect(ten.outputTokens).toBe(one.outputTokens * 10);
  });
});

describe("estimateReadingGuideCost", () => {
  it("returns a non-zero cost for non-empty source text", () => {
    const est = estimateReadingGuideCost({
      sourceText: "The OSI model has seven layers.".repeat(50),
    });
    expect(est.cost).toBeGreaterThan(0);
    expect(est.outputTokens).toBeGreaterThanOrEqual(1500);
  });

  it("scales with source length", () => {
    const short = estimateReadingGuideCost({ sourceText: "x".repeat(500) });
    const long = estimateReadingGuideCost({ sourceText: "x".repeat(50_000) });
    expect(long.outputTokens).toBeGreaterThan(short.outputTokens);
    expect(long.cost).toBeGreaterThan(short.cost);
  });
});
