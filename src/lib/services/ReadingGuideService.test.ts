import { describe, it, expect, vi, beforeEach } from "vitest";
import type Database from "better-sqlite3";
import { createTestDb } from "@/test/createTestDb";
import { seedStudySet, seedTopic } from "@/test/fixtures";
import { SqliteStudySetRepository } from "@/lib/repositories/SqliteStudySetRepository";
import { SqliteTopicRepository } from "@/lib/repositories/SqliteTopicRepository";

const { generateMock } = vi.hoisted(() => ({ generateMock: vi.fn() }));
vi.mock("@/lib/ai/readingGuide", () => ({
  generateReadingGuide: generateMock,
}));

import { ReadingGuideService } from "./ReadingGuideService";

describe("ReadingGuideService", () => {
  let db: Database.Database;
  let studySetRepo: SqliteStudySetRepository;
  let service: ReadingGuideService;

  beforeEach(() => {
    db = createTestDb();
    studySetRepo = new SqliteStudySetRepository(db);
    service = new ReadingGuideService(
      studySetRepo,
      new SqliteTopicRepository(db)
    );
    seedStudySet(db, "s1");

    // Mirror the real generator: stamp sourceChars from the source text.
    generateMock.mockReset();
    generateMock.mockImplementation(
      async ({ sourceText }: { sourceText: string }) => ({
        overview: "An overview.",
        sections: [
          {
            heading: "Section",
            summary: "Summary.",
            explanation: "Explanation.",
            keyTerms: [],
            example: "",
          },
        ],
        keyTakeaways: ["A takeaway."],
        generatedAt: Date.now(),
        sourceChars: sourceText.length,
      })
    );
  });

  it("getGuide returns null when no guide has been generated", () => {
    expect(service.getGuide("s1")).toEqual({ guide: null, stale: false });
  });

  it("generateAndSave persists the guide and returns it", async () => {
    const guide = await service.generateAndSave("s1");
    expect(guide.overview).toBe("An overview.");
    expect(studySetRepo.getReadingGuide("s1")).not.toBeNull();
  });

  it("a saved guide round-trips through getGuide", async () => {
    await service.generateAndSave("s1");
    const state = service.getGuide("s1");
    expect(state.guide?.sections).toHaveLength(1);
    expect(state.stale).toBe(false);
  });

  it("passes existing topic names to the generator", async () => {
    seedTopic(db, { id: "t1", studySetId: "s1", name: "Routing" });
    await service.generateAndSave("s1");
    expect(generateMock.mock.calls[0][0].topicNames).toContain("Routing");
  });

  it("marks the guide stale once the source material changes", async () => {
    await service.generateAndSave("s1");
    expect(service.getGuide("s1").stale).toBe(false);

    studySetRepo.appendSourceText("s1", "newly added material");
    expect(service.getGuide("s1").stale).toBe(true);
  });

  it("generateAndSave throws for an unknown study set", async () => {
    await expect(service.generateAndSave("missing")).rejects.toThrow(
      /not found/i
    );
  });

  it("getGuide ignores a corrupt stored guide", () => {
    studySetRepo.setReadingGuide("s1", "{not valid json");
    expect(service.getGuide("s1")).toEqual({ guide: null, stale: false });
  });
});
