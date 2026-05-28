/**
 * AI cost pricing + estimation.
 *
 * Pure logic — no Anthropic SDK dependency — so this module is safe to import
 * from client components for pre-call estimates as well as from the server for
 * post-call exact cost. Keep estimates calibrated against actual usage logged
 * in `logs/app.log` and bias slightly high so the dialog never under-quotes.
 */

/** Claude Sonnet 4.6 — USD per million tokens. Update here if pricing changes. */
export const PRICING = {
  inputPerMTok: 3.0,
  outputPerMTok: 15.0,
  cacheWritePerMTok: 3.75, // 1.25× base input
  cacheReadPerMTok: 0.3, // 0.1× base input
} as const;

/** Maximum output tokens we request — kept in sync with generate.ts / readingGuide.ts. */
const MAX_OUTPUT_TOKENS = 16_000;

/** Token-per-item heuristics, biased a little high to avoid under-quoting. */
const SYSTEM_TOKENS = {
  generation: 1800,
  grading: 1200,
  readingGuide: 1500,
} as const;

const OUTPUT_PER_QUESTION = {
  flashcard: 90,
  mcq: 200,
  freeResponse: 320,
} as const;

/** Output tokens per topic block (name + ~5 subtopics). */
const OUTPUT_PER_TOPIC = 60;
/** Heuristic topic count when we don't know how many the model will identify. */
const ASSUMED_TOPIC_COUNT = 8;
/** Output tokens per graded answer (four criteria integers + feedback sentence + JSON). */
const OUTPUT_PER_GRADED_ANSWER = 120;
/** Headroom added to user prompts to cover JSON overhead, instructions wrapper, etc. */
const USER_PROMPT_OVERHEAD_TOKENS = 200;

/** Actual usage breakdown from an Anthropic response, plus the exact USD cost. */
export interface AIUsage {
  /** Non-cached input tokens. */
  inputTokens: number;
  outputTokens: number;
  /** Tokens written to the prompt cache on this call (priced at cache-write rate). */
  cacheWriteTokens: number;
  /** Tokens read from the prompt cache on this call (priced at cache-read rate). */
  cacheReadTokens: number;
  /** Exact total cost in USD. */
  costUsd: number;
}

/** Pre-call estimate for an upcoming AI request. */
export interface CostEstimate {
  inputTokens: number;
  outputTokens: number;
  /** Best-guess cost — assumes a fresh prompt-cache write (realistic worst case). */
  cost: number;
  /** Lower bound — assumes the system prompt is already cached. */
  low: number;
  /** Upper bound — best guess + 25% to cover variance. */
  high: number;
}

/** Standard chars-per-token heuristic (~4 chars/token for English). */
export function estimateTokensFromText(text: string): number {
  return Math.ceil(text.length / 4);
}

/** Standalone cost math — used by both the live mapper and the estimators. */
function computeCost(args: {
  inputTokens: number;
  outputTokens: number;
  cacheWriteTokens: number;
  cacheReadTokens: number;
}): number {
  return (
    (args.inputTokens * PRICING.inputPerMTok) / 1_000_000 +
    (args.outputTokens * PRICING.outputPerMTok) / 1_000_000 +
    (args.cacheWriteTokens * PRICING.cacheWritePerMTok) / 1_000_000 +
    (args.cacheReadTokens * PRICING.cacheReadPerMTok) / 1_000_000
  );
}

/** Maps Anthropic's `response.usage` to our `AIUsage` with exact USD cost. */
export function usageFromAnthropic(u: {
  input_tokens: number;
  output_tokens: number;
  cache_creation_input_tokens?: number | null;
  cache_read_input_tokens?: number | null;
}): AIUsage {
  const inputTokens = u.input_tokens ?? 0;
  const outputTokens = u.output_tokens ?? 0;
  const cacheWriteTokens = u.cache_creation_input_tokens ?? 0;
  const cacheReadTokens = u.cache_read_input_tokens ?? 0;
  return {
    inputTokens,
    outputTokens,
    cacheWriteTokens,
    cacheReadTokens,
    costUsd: computeCost({
      inputTokens,
      outputTokens,
      cacheWriteTokens,
      cacheReadTokens,
    }),
  };
}

/**
 * Formats a USD amount for the UI:
 *   `$0.004` for amounts under one cent,
 *   `$0.04`  for amounts at least one cent.
 */
export function formatUsd(amount: number): string {
  if (!Number.isFinite(amount) || amount <= 0) return "$0.00";
  if (amount < 0.01) return `$${amount.toFixed(3)}`;
  return `$${amount.toFixed(2)}`;
}

/**
 * Builds a cost range with `cost` (cache-write path), `low` (cache-read path),
 * and `high` (cost × `highMultiplier`). All three include the same user/output
 * token cost. The default multiplier (1.25) covers per-call variance; callers
 * that can retry (generation's top-up loop) should pass a larger value to be
 * honest in the dialog.
 */
function buildRange(args: {
  systemTokens: number;
  userTokens: number;
  outputTokens: number;
  highMultiplier?: number;
}): Omit<CostEstimate, "inputTokens" | "outputTokens"> {
  const baseInput =
    (args.userTokens * PRICING.inputPerMTok) / 1_000_000 +
    (args.outputTokens * PRICING.outputPerMTok) / 1_000_000;
  const cost =
    baseInput +
    (args.systemTokens * PRICING.cacheWritePerMTok) / 1_000_000;
  const low =
    baseInput +
    (args.systemTokens * PRICING.cacheReadPerMTok) / 1_000_000;
  const highMultiplier = args.highMultiplier ?? 1.25;
  return { cost, low, high: cost * highMultiplier };
}

/** Estimate for `POST /api/generate` — generating questions from source text. */
export function estimateGenerationCost(params: {
  sourceText: string;
  counts: { flashcard: number; mcq: number; freeResponse: number };
  avoidQuestions?: string[];
}): CostEstimate {
  const sourceTokens = estimateTokensFromText(params.sourceText);
  const avoidTokens = (params.avoidQuestions ?? []).reduce(
    (sum, q) => sum + estimateTokensFromText(q),
    0
  );
  const userTokens = sourceTokens + avoidTokens + USER_PROMPT_OVERHEAD_TOKENS;

  const outputTokens =
    params.counts.flashcard * OUTPUT_PER_QUESTION.flashcard +
    params.counts.mcq * OUTPUT_PER_QUESTION.mcq +
    params.counts.freeResponse * OUTPUT_PER_QUESTION.freeResponse +
    ASSUMED_TOPIC_COUNT * OUTPUT_PER_TOPIC;

  const range = buildRange({
    systemTokens: SYSTEM_TOKENS.generation,
    userTokens,
    outputTokens,
    // Generation may retry up to 3 times to top up duplicates — bump the
    // upper bound so the cost dialog doesn't under-quote that worst case.
    highMultiplier: 1.75,
  });
  return {
    inputTokens: SYSTEM_TOKENS.generation + userTokens,
    outputTokens,
    ...range,
  };
}

/** Estimate for `POST /api/grade` — grading free-response answers. */
export function estimateGradingCost(params: {
  answerCount: number;
  /** Total characters across question texts in the batch. */
  totalQuestionChars: number;
  /** Total characters across model answers in the batch. */
  totalModelAnswerChars: number;
  /** Total characters across student-typed answers (0 if unknown yet). */
  totalStudentAnswerChars: number;
}): CostEstimate {
  const payloadChars =
    params.totalQuestionChars +
    params.totalModelAnswerChars +
    params.totalStudentAnswerChars;
  const userTokens =
    estimateTokensFromText("x".repeat(payloadChars)) +
    USER_PROMPT_OVERHEAD_TOKENS;

  const outputTokens = params.answerCount * OUTPUT_PER_GRADED_ANSWER;

  const range = buildRange({
    systemTokens: SYSTEM_TOKENS.grading,
    userTokens,
    outputTokens,
  });
  return {
    inputTokens: SYSTEM_TOKENS.grading + userTokens,
    outputTokens,
    ...range,
  };
}

/** Estimate for `POST /api/questions/[id]/explain` — one tutor-style answer. */
export function estimateExplanationCost(params: {
  question: string;
  modelAnswer: string;
  type: "flashcard" | "mcq" | "freeResponse";
  options?: string[] | null;
  studentAnswer?: string | null;
}): CostEstimate {
  const optionsChars =
    params.type === "mcq" && Array.isArray(params.options)
      ? params.options.reduce((s, o) => s + o.length, 0)
      : 0;
  const userTokens =
    estimateTokensFromText(params.question) +
    estimateTokensFromText(params.modelAnswer) +
    estimateTokensFromText(params.studentAnswer ?? "") +
    estimateTokensFromText("x".repeat(optionsChars)) +
    USER_PROMPT_OVERHEAD_TOKENS;

  // 1–4 short paragraphs ≈ ~600 output tokens on average; cap matches MAX_TOKENS.
  const outputTokens = 600;

  const range = buildRange({
    systemTokens: SYSTEM_TOKENS.grading, // same scale as grading prompt
    userTokens,
    outputTokens,
  });
  return {
    inputTokens: SYSTEM_TOKENS.grading + userTokens,
    outputTokens,
    ...range,
  };
}

/** Estimate for `POST /api/study-sets/[id]/reading-guide` — building the guide. */
export function estimateReadingGuideCost(params: {
  sourceText: string;
}): CostEstimate {
  const sourceTokens = estimateTokensFromText(params.sourceText);
  const userTokens = sourceTokens + USER_PROMPT_OVERHEAD_TOKENS;

  // A digestible guide is usually longer than its source; clamp inside our budget.
  const rawOutput = Math.ceil(sourceTokens * 1.5);
  const outputTokens = Math.max(1500, Math.min(MAX_OUTPUT_TOKENS, rawOutput));

  const range = buildRange({
    systemTokens: SYSTEM_TOKENS.readingGuide,
    userTokens,
    outputTokens,
  });
  return {
    inputTokens: SYSTEM_TOKENS.readingGuide + userTokens,
    outputTokens,
    ...range,
  };
}
