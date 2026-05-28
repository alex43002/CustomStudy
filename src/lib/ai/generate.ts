import type {
  GenerationCounts,
  GenerationResult,
  GeneratedQuestion,
  GeneratedTopic,
  QuestionType,
} from "@/types";
import { getAnthropicClient } from "./client";
import {
  GENERATION_SYSTEM_PROMPT,
  buildGenerationUserPrompt,
} from "./prompts";
import { parseGenerationResult } from "./parse";
import { logger, describeError } from "@/lib/logger";
import { usageFromAnthropic, type AIUsage } from "@/lib/pricing";

const MODEL = "claude-sonnet-4-6";
const MAX_TOKENS = 16_000;
/** Hard cap on retry rounds when topping up after duplicates. */
const MAX_ATTEMPTS = 3;

/** Default question bank size — small enough to fit reliably in one response. */
export const DEFAULT_GENERATION_COUNTS = {
  flashcard: 15,
  mcq: 15,
  freeResponse: 10,
};

export interface GenerateQuestionsOptions {
  sourceText: string;
  counts: GenerationCounts;
  /** Existing question fronts the generation must not duplicate (used on expand). */
  avoidQuestions?: string[];
  /** Receives the exact post-call cost so callers can surface it to the user. */
  onUsage?: (usage: AIUsage) => void;
}

/** Normalizes a question front for duplicate detection. */
function normalizeFront(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

/** Per-type counter helper. */
function totalCount(c: GenerationCounts): number {
  return c.flashcard + c.mcq + c.freeResponse;
}

/** Returns the per-type shortfall between requested and what's already kept. */
function shortfall(
  requested: GenerationCounts,
  kept: Record<QuestionType, GeneratedQuestion[]>
): GenerationCounts {
  return {
    flashcard: Math.max(0, requested.flashcard - kept.flashcard.length),
    mcq: Math.max(0, requested.mcq - kept.mcq.length),
    freeResponse: Math.max(0, requested.freeResponse - kept.freeResponse.length),
  };
}

/** Sums two `AIUsage` objects field-by-field. */
function addUsage(a: AIUsage, b: AIUsage): AIUsage {
  return {
    inputTokens: a.inputTokens + b.inputTokens,
    outputTokens: a.outputTokens + b.outputTokens,
    cacheWriteTokens: a.cacheWriteTokens + b.cacheWriteTokens,
    cacheReadTokens: a.cacheReadTokens + b.cacheReadTokens,
    costUsd: a.costUsd + b.costUsd,
  };
}

/** Merges generated topic lists by case-insensitive name; pools subtopics. */
function mergeTopics(existing: GeneratedTopic[], incoming: GeneratedTopic[]): GeneratedTopic[] {
  const byKey = new Map<string, GeneratedTopic>();
  const add = (t: GeneratedTopic) => {
    const key = t.name.trim().toLowerCase();
    if (key.length === 0) return;
    const cur = byKey.get(key);
    if (!cur) {
      byKey.set(key, { name: t.name, subtopics: [...(t.subtopics ?? [])] });
      return;
    }
    const seen = new Set(cur.subtopics.map((s) => s.toLowerCase()));
    for (const sub of t.subtopics ?? []) {
      if (!seen.has(sub.toLowerCase())) {
        cur.subtopics.push(sub);
        seen.add(sub.toLowerCase());
      }
    }
  };
  for (const t of existing) add(t);
  for (const t of incoming) add(t);
  return Array.from(byKey.values());
}

interface GenerateOnceResult {
  topics: GeneratedTopic[];
  questions: GeneratedQuestion[];
  usage: AIUsage;
}

/**
 * Single Claude call → parsed result + usage. The retry loop in
 * `generateQuestions` calls this once per attempt with a shrinking
 * `counts` (per-type shortfall) and a growing `avoidQuestions`.
 */
async function generateOnce(
  options: GenerateQuestionsOptions
): Promise<GenerateOnceResult> {
  const client = getAnthropicClient();
  const avoidQuestions = options.avoidQuestions ?? [];
  const userPrompt = buildGenerationUserPrompt(
    options.sourceText,
    options.counts,
    avoidQuestions
  );
  const totalRequested = totalCount(options.counts);

  logger.info("generate", "requesting generation", {
    model: MODEL,
    maxTokens: MAX_TOKENS,
    counts: options.counts,
    totalRequested,
    sourceChars: options.sourceText.length,
    avoidCount: avoidQuestions.length,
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
          text: GENERATION_SYSTEM_PROMPT,
          cache_control: { type: "ephemeral" },
        },
      ],
      messages: [{ role: "user", content: userPrompt }],
    });
  } catch (err) {
    logger.error("generate", "Anthropic API call failed", describeError(err));
    throw new Error(
      `AI request failed: ${err instanceof Error ? err.message : String(err)}`
    );
  }

  const u = response.usage;
  const usage = usageFromAnthropic(u);
  logger.info("generate", "response received", {
    stopReason: response.stop_reason,
    inputTokens: u.input_tokens,
    outputTokens: u.output_tokens,
    cacheWriteTokens: u.cache_creation_input_tokens ?? 0,
    cacheReadTokens: u.cache_read_input_tokens ?? 0,
    costUsd: usage.costUsd,
    elapsedMs: Date.now() - startedAt,
  });

  if (response.stop_reason === "max_tokens") {
    logger.error("generate", "response truncated at max_tokens", {
      maxTokens: MAX_TOKENS,
      totalRequested,
    });
    throw new Error(
      "The model's response was cut off because it hit the token limit. " +
        "Try generating fewer questions or using shorter source material."
    );
  }

  const raw =
    response.content[0]?.type === "text" ? response.content[0].text : "";

  try {
    const result = parseGenerationResult(raw);
    logger.info("generate", "generation parsed", {
      topics: result.topics.length,
      questions: result.questions.length,
    });
    return { topics: result.topics, questions: result.questions, usage };
  } catch (err) {
    logger.error("generate", "failed to parse generation response", {
      ...describeError(err),
      rawLength: raw.length,
      rawHead: raw.slice(0, 1000),
      rawTail: raw.slice(-500),
    });
    throw new Error(
      "The AI response could not be parsed into study content. Please try again."
    );
  }
}

/**
 * Generates exactly `counts` unique, non-duplicate questions from the source
 * material, retrying up to `MAX_ATTEMPTS` times to top up any per-type
 * shortfall (which happens when the model returns duplicates of existing
 * `avoidQuestions` or of its own earlier output). If the material genuinely
 * can't produce the requested count after three rounds, the result is
 * returned with `incomplete: true` and the partial questions — the caller
 * surfaces a warning. `onUsage` is invoked once with the *summed* cost.
 */
export async function generateQuestions(
  options: GenerateQuestionsOptions
): Promise<GenerationResult> {
  const requested = options.counts;
  const initialAvoid = options.avoidQuestions ?? [];

  const kept: Record<QuestionType, GeneratedQuestion[]> = {
    flashcard: [],
    mcq: [],
    freeResponse: [],
  };
  const seenFronts = new Set(initialAvoid.map(normalizeFront));
  let topics: GeneratedTopic[] = [];
  let totalUsage: AIUsage = {
    inputTokens: 0,
    outputTokens: 0,
    cacheWriteTokens: 0,
    cacheReadTokens: 0,
    costUsd: 0,
  };

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const need = shortfall(requested, kept);
    if (totalCount(need) === 0) break;

    if (attempt > 0) {
      logger.info("generate", "topping up after dedupe shortfall", {
        attempt: attempt + 1,
        maxAttempts: MAX_ATTEMPTS,
        need,
        keptSoFar: {
          flashcard: kept.flashcard.length,
          mcq: kept.mcq.length,
          freeResponse: kept.freeResponse.length,
        },
      });
    }

    // Build the avoid list for this round: original avoids + every front kept so far.
    const avoidThisRound = [
      ...initialAvoid,
      ...kept.flashcard.map((q) => q.front),
      ...kept.mcq.map((q) => q.front),
      ...kept.freeResponse.map((q) => q.front),
    ];

    const round = await generateOnce({
      sourceText: options.sourceText,
      counts: need,
      avoidQuestions: avoidThisRound,
    });
    totalUsage = addUsage(totalUsage, round.usage);
    topics = mergeTopics(topics, round.topics);

    let dropped = 0;
    let overfill = 0;
    for (const q of round.questions) {
      const key = normalizeFront(q.front);
      if (key.length === 0 || seenFronts.has(key)) {
        dropped++;
        continue;
      }
      const type = q.type as QuestionType;
      if (!kept[type]) {
        // Unknown type from the model — skip defensively.
        dropped++;
        continue;
      }
      if (kept[type].length >= requested[type]) {
        overfill++;
        continue;
      }
      kept[type].push(q);
      seenFronts.add(key);
    }
    if (dropped > 0 || overfill > 0) {
      logger.warn("generate", "deduped round questions", {
        attempt: attempt + 1,
        dropped,
        overfill,
        kept: {
          flashcard: kept.flashcard.length,
          mcq: kept.mcq.length,
          freeResponse: kept.freeResponse.length,
        },
      });
    }
  }

  const produced = {
    flashcard: kept.flashcard.length,
    mcq: kept.mcq.length,
    freeResponse: kept.freeResponse.length,
  };
  const totalProduced = totalCount(produced);
  const totalRequested = totalCount(requested);
  const incomplete = totalProduced < totalRequested;

  if (incomplete) {
    logger.warn(
      "generate",
      "could not produce requested count after retries",
      { requested, produced, attempts: MAX_ATTEMPTS }
    );
  }

  options.onUsage?.(totalUsage);

  return {
    topics,
    questions: [...kept.flashcard, ...kept.mcq, ...kept.freeResponse],
    incomplete,
  };
}
