import type { ReadingGuide } from "@/types";
import { getAnthropicClient } from "./client";
import {
  READING_GUIDE_SYSTEM_PROMPT,
  buildReadingGuideUserPrompt,
} from "./prompts";
import { parseReadingGuide } from "./parse";
import { logger, describeError } from "@/lib/logger";
import { usageFromAnthropic, type AIUsage } from "@/lib/pricing";

const MODEL = "claude-sonnet-4-6";
const MAX_TOKENS = 16_000;

export interface GenerateReadingGuideOptions {
  sourceText: string;
  /** Existing topic names — passed as structural hints for the guide's sections. */
  topicNames?: string[];
  /** Receives the exact post-call cost so callers can surface it to the user. */
  onUsage?: (usage: AIUsage) => void;
}

/**
 * Turns a study set's source material into a readable study guide in a single
 * (non-streaming) Claude call. READING_GUIDE_SYSTEM_PROMPT is passed in the
 * `system` parameter with an explicit ephemeral cache breakpoint. Every step is
 * logged; failures throw clear, human-readable errors after logging the cause.
 */
export async function generateReadingGuide(
  options: GenerateReadingGuideOptions
): Promise<ReadingGuide> {
  const client = getAnthropicClient();
  const topicNames = options.topicNames ?? [];
  const userPrompt = buildReadingGuideUserPrompt(
    options.sourceText,
    topicNames
  );

  logger.info("readingGuide", "requesting reading guide", {
    model: MODEL,
    maxTokens: MAX_TOKENS,
    sourceChars: options.sourceText.length,
    topicCount: topicNames.length,
  });

  const startedAt = Date.now();
  let response;
  try {
    response = await client.messages.create({
      model: MODEL,
      max_tokens: MAX_TOKENS,
      system: [
        {
          type: "text",
          text: READING_GUIDE_SYSTEM_PROMPT,
          cache_control: { type: "ephemeral" },
        },
      ],
      messages: [{ role: "user", content: userPrompt }],
    });
  } catch (err) {
    logger.error("readingGuide", "Anthropic API call failed", describeError(err));
    throw new Error(
      `AI request failed: ${err instanceof Error ? err.message : String(err)}`
    );
  }

  const u = response.usage;
  const usage = usageFromAnthropic(u);
  logger.info("readingGuide", "response received", {
    stopReason: response.stop_reason,
    inputTokens: u.input_tokens,
    outputTokens: u.output_tokens,
    cacheWriteTokens: u.cache_creation_input_tokens ?? 0,
    cacheReadTokens: u.cache_read_input_tokens ?? 0,
    costUsd: usage.costUsd,
    elapsedMs: Date.now() - startedAt,
  });
  options.onUsage?.(usage);

  if (response.stop_reason === "max_tokens") {
    logger.error("readingGuide", "response truncated at max_tokens", {
      maxTokens: MAX_TOKENS,
    });
    throw new Error(
      "The model's response was cut off because it hit the token limit. " +
        "Try using shorter source material."
    );
  }

  const raw =
    response.content[0]?.type === "text" ? response.content[0].text : "";

  try {
    const parsed = parseReadingGuide(raw);
    const guide: ReadingGuide = {
      ...parsed,
      generatedAt: Date.now(),
      sourceChars: options.sourceText.length,
    };
    logger.info("readingGuide", "reading guide parsed", {
      sections: guide.sections.length,
      keyTakeaways: guide.keyTakeaways.length,
    });
    return guide;
  } catch (err) {
    logger.error("readingGuide", "failed to parse reading guide response", {
      ...describeError(err),
      rawLength: raw.length,
      rawHead: raw.slice(0, 1000),
      rawTail: raw.slice(-500),
    });
    throw new Error(
      "The AI response could not be parsed into a reading guide. Please try again."
    );
  }
}
