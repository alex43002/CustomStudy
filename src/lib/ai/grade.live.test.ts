import { describe, it, expect } from "vitest";
import { gradeAnswers } from "./grade";

/**
 * Live integration test — makes a real (small) Anthropic API call.
 * Opt-in only: runs when RUN_LIVE_AI_TESTS is set (via `npm run test:ai`).
 */
const enabled = !!process.env.RUN_LIVE_AI_TESTS;

if (enabled) {
  try {
    process.loadEnvFile(".env.local");
  } catch {
    // key may already be present in the environment
  }
}

describe.skipIf(!enabled)("live: gradeAnswers", () => {
  it("grades a real answer via the Anthropic API", async () => {
    expect(
      process.env.ANTHROPIC_API_KEY,
      "ANTHROPIC_API_KEY must be set (in .env.local or the environment)"
    ).toBeTruthy();

    const results = await gradeAnswers([
      {
        questionIndex: 0,
        question: "Which transport-layer protocol provides reliable delivery?",
        modelAnswer:
          "TCP provides reliable, ordered, connection-oriented delivery.",
        studentAnswer: "TCP — it guarantees ordered and reliable delivery.",
      },
    ]);

    expect(results).toHaveLength(1);
    expect(results[0].score).toBeGreaterThanOrEqual(0);
    expect(results[0].score).toBeLessThanOrEqual(100);
    expect(typeof results[0].feedback).toBe("string");
    expect(typeof results[0].isCorrect).toBe("boolean");
  }, 60_000);
});
