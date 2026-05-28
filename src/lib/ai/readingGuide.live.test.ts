import { describe, it, expect } from "vitest";
import { generateReadingGuide } from "./readingGuide";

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

describe.skipIf(!enabled)("live: generateReadingGuide", () => {
  it("generates a real reading guide from the Anthropic API", async () => {
    expect(
      process.env.ANTHROPIC_API_KEY,
      "ANTHROPIC_API_KEY must be set (in .env.local or the environment)"
    ).toBeTruthy();

    const sourceText =
      "The OSI model has seven layers: physical, data link, network, " +
      "transport, session, presentation, and application. TCP operates at " +
      "the transport layer and provides reliable, ordered delivery; UDP is " +
      "connectionless and faster but unreliable.";

    const guide = await generateReadingGuide({
      sourceText,
      topicNames: ["OSI Model", "Transport Protocols"],
    });

    expect(guide.overview.length).toBeGreaterThan(0);
    expect(guide.sections.length).toBeGreaterThan(0);
    for (const section of guide.sections) {
      expect(section.heading.length).toBeGreaterThan(0);
      expect(section.explanation.length).toBeGreaterThan(0);
    }
    expect(guide.sourceChars).toBe(sourceText.length);
    expect(guide.generatedAt).toBeGreaterThan(0);
  }, 90_000);
});
