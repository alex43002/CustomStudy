import { getAnthropicClient } from "./client";
import {
  EXPLANATION_SYSTEM_PROMPT,
  buildExplanationUserPrompt,
} from "./prompts";
import { parseExplanation } from "./parse";
import { logger, describeError } from "@/lib/logger";
import { usageFromAnthropic, type AIUsage } from "@/lib/pricing";
import type { QuestionType } from "@/types";

const MODEL = "claude-sonnet-4-6";
const MAX_TOKENS = 1024; // 1–4 short paragraphs is plenty

export interface ExplainAnswerInput {
  question: string;
  modelAnswer: string;
  type: QuestionType;
  options?: string[] | null;
  studentAnswer?: string | null;
}

export interface ExplainAnswerOptions {
  onUsage?: (usage: AIUsage) => void;
}

/**
 * Generates a tutor-style prose explanation for one answered question.
 * The static system prompt is cached via `cache_control: ephemeral`, so the
 * second and subsequent explanations in a window are billed at cache-read
 * pricing on the input side.
 */
export async function explainAnswer(
  input: ExplainAnswerInput,
  options: ExplainAnswerOptions = {}
): Promise<{ explanation: string }> {
  const client = getAnthropicClient();
  const userPrompt = buildExplanationUserPrompt(input);

  logger.info("explain", "requesting explanation", {
    model: MODEL,
    maxTokens: MAX_TOKENS,
    type: input.type,
    questionChars: input.question.length,
  });

  let response;
  try {
    response = await client.messages.create({
      model: MODEL,
      max_tokens: MAX_TOKENS,
      system: [
        {
          type: "text",
          text: EXPLANATION_SYSTEM_PROMPT,
          cache_control: { type: "ephemeral" },
        },
      ],
      messages: [{ role: "user", content: userPrompt }],
    });
  } catch (err) {
    logger.error("explain", "Anthropic API call failed", describeError(err));
    throw new Error(
      `AI explanation request failed: ${
        err instanceof Error ? err.message : String(err)
      }`
    );
  }

  const u = response.usage;
  const usage = usageFromAnthropic(u);
  logger.info("explain", "response received", {
    stopReason: response.stop_reason,
    inputTokens: u.input_tokens,
    outputTokens: u.output_tokens,
    cacheWriteTokens: u.cache_creation_input_tokens ?? 0,
    cacheReadTokens: u.cache_read_input_tokens ?? 0,
    costUsd: usage.costUsd,
  });
  options.onUsage?.(usage);

  if (response.stop_reason === "max_tokens") {
    logger.warn("explain", "response hit max_tokens", { maxTokens: MAX_TOKENS });
    // The explanation may be truncated mid-sentence but is still useful.
  }

  const raw =
    response.content[0]?.type === "text" ? response.content[0].text : "";
  const explanation = parseExplanation(raw);
  if (explanation.length === 0) {
    throw new Error("The AI returned an empty explanation. Please try again.");
  }
  logger.info("explain", "explanation parsed", { chars: explanation.length });
  return { explanation };
}
