import type { GradeRequest, GradeResult, CriterionScore } from "@/types";
import { getAnthropicClient } from "./client";
import { GRADING_SYSTEM_PROMPT, buildGradingUserPrompt } from "./prompts";
import { extractJson } from "./parse";
import { FREE_RESPONSE_CRITERIA } from "@/lib/rubrics";
import { logger, describeError } from "@/lib/logger";
import { usageFromAnthropic, type AIUsage } from "@/lib/pricing";

export interface GradeAnswersOptions {
  /** Receives the exact post-call cost so callers can surface it to the user. */
  onUsage?: (usage: AIUsage) => void;
}

const MODEL = "claude-sonnet-4-6";
const MAX_TOKENS = 8_192;

/** The model's raw per-answer grade — one integer per criterion plus feedback. */
type RawGrade = Record<string, number | string | undefined> & {
  questionIndex?: number;
  feedback?: string;
};

function clampPoints(value: unknown, max: number): number {
  const n = typeof value === "number" && Number.isFinite(value) ? Math.round(value) : 0;
  return Math.max(0, Math.min(max, n));
}

/**
 * Builds a GradeResult from the model's raw per-criterion output.
 * The total score is the sum of the four clamped criterion scores, so the
 * breakdown shown to the user always adds up exactly.
 */
function toGradeResult(raw: RawGrade, fallbackIndex: number): GradeResult {
  const criteria: CriterionScore[] = FREE_RESPONSE_CRITERIA.map((c) => ({
    name: c.name,
    points: clampPoints(raw[c.name.toLowerCase()], c.points),
    max: c.points,
  }));
  const score = criteria.reduce((sum, c) => sum + c.points, 0);
  return {
    questionIndex:
      typeof raw.questionIndex === "number" ? raw.questionIndex : fallbackIndex,
    score,
    isCorrect: score >= 70,
    feedback: typeof raw.feedback === "string" ? raw.feedback : "",
    criteria,
  };
}

/**
 * Grades free-response answers in a single batch call.
 * GRADING_SYSTEM_PROMPT is passed in the `system` parameter with an explicit
 * ephemeral cache breakpoint so the static rubric is cached across sessions.
 */
export async function gradeAnswers(
  answers: GradeRequest[],
  options: GradeAnswersOptions = {}
): Promise<GradeResult[]> {
  if (answers.length === 0) return [];

  const client = getAnthropicClient();
  const userPrompt = buildGradingUserPrompt(answers);

  logger.info("grade", "requesting grading", {
    model: MODEL,
    maxTokens: MAX_TOKENS,
    answerCount: answers.length,
  });

  let response;
  try {
    response = await client.messages.create({
      model: MODEL,
      max_tokens: MAX_TOKENS,
      system: [
        {
          type: "text",
          text: GRADING_SYSTEM_PROMPT,
          cache_control: { type: "ephemeral" },
        },
      ],
      messages: [{ role: "user", content: userPrompt }],
    });
  } catch (err) {
    logger.error("grade", "Anthropic API call failed", describeError(err));
    throw new Error(
      `AI grading request failed: ${
        err instanceof Error ? err.message : String(err)
      }`
    );
  }

  const u = response.usage;
  const usage = usageFromAnthropic(u);
  logger.info("grade", "response received", {
    stopReason: response.stop_reason,
    inputTokens: u.input_tokens,
    outputTokens: u.output_tokens,
    cacheWriteTokens: u.cache_creation_input_tokens ?? 0,
    cacheReadTokens: u.cache_read_input_tokens ?? 0,
    costUsd: usage.costUsd,
  });
  options.onUsage?.(usage);

  if (response.stop_reason === "max_tokens") {
    logger.error("grade", "response truncated at max_tokens", {
      maxTokens: MAX_TOKENS,
      answerCount: answers.length,
    });
    throw new Error(
      "The grading response was cut off because it hit the token limit. " +
        "Try a test with fewer questions."
    );
  }

  const raw =
    response.content[0]?.type === "text" ? response.content[0].text : "";

  try {
    const parsed = JSON.parse(extractJson(raw, "array")) as RawGrade[];
    const results = parsed.map((g, i) => toGradeResult(g, i));
    logger.info("grade", "grading parsed", { graded: results.length });
    return results;
  } catch (err) {
    logger.error("grade", "failed to parse grading response", {
      ...describeError(err),
      rawLength: raw.length,
      rawHead: raw.slice(0, 1000),
      rawTail: raw.slice(-500),
    });
    throw new Error(
      "The grading response could not be parsed. Please try again."
    );
  }
}
