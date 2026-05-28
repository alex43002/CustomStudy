import { describe, it, expect } from "vitest";
import { generateQuestions } from "./generate";

/**
 * Live integration test — makes a real (small) Anthropic API call.
 * Opt-in only: runs when RUN_LIVE_AI_TESTS is set (via `npm run test:ai`).
 * Skipped by the default `npm test` so the suite never costs money on its own.
 */
const enabled = !!process.env.RUN_LIVE_AI_TESTS;

if (enabled) {
  try {
    process.loadEnvFile(".env.local");
  } catch {
    // key may already be present in the environment
  }
}

describe.skipIf(!enabled)("live: generateQuestions", () => {
  it("generates real study content from the Anthropic API", async () => {
    expect(
      process.env.ANTHROPIC_API_KEY,
      "ANTHROPIC_API_KEY must be set (in .env.local or the environment)"
    ).toBeTruthy();

    const result = await generateQuestions({
      sourceText:
        "The OSI model has seven layers: physical, data link, network, " +
        "transport, session, presentation, and application. TCP operates at " +
        "the transport layer and provides reliable, ordered delivery; UDP is " +
        "connectionless and faster but unreliable.",
      counts: { flashcard: 2, mcq: 1, freeResponse: 1 },
    });

    expect(result.topics.length).toBeGreaterThan(0);
    expect(result.questions.length).toBeGreaterThan(0);
    for (const q of result.questions) {
      expect(q.front.length).toBeGreaterThan(0);
      expect(q.back.length).toBeGreaterThan(0);
      expect(["flashcard", "mcq", "freeResponse"]).toContain(q.type);
    }
  }, 90_000);
});
