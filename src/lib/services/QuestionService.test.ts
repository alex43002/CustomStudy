import { describe, it, expect, beforeEach } from "vitest";
import type Database from "better-sqlite3";
import { createTestDb } from "@/test/createTestDb";
import { QuestionService } from "./QuestionService";
import { SqliteQuestionRepository } from "@/lib/repositories/SqliteQuestionRepository";
import { seedStudySet, seedQuestion } from "@/test/fixtures";

describe("QuestionService", () => {
  let db: Database.Database;
  let service: QuestionService;

  beforeEach(() => {
    db = createTestDb();
    service = new QuestionService(new SqliteQuestionRepository(db));
    seedStudySet(db, "s1");
  });

  it("getForStudy returns typed questions for a non-adaptive mode", () => {
    seedQuestion(db, { id: "q1", studySetId: "s1", type: "mcq" });
    seedQuestion(db, { id: "q2", studySetId: "s1", type: "flashcard" });

    const mcq = service.getForStudy("s1", "mcq", 10);
    expect(mcq).toHaveLength(1);
    expect(mcq[0].type).toBe("mcq");
  });

  it("getForStudy uses the SM-2 due queue for adaptive mode", () => {
    seedQuestion(db, { id: "due", studySetId: "s1", nextReview: 0 });
    seedQuestion(db, {
      id: "future",
      studySetId: "s1",
      nextReview: Date.now() + 9_999_999,
    });

    const queue = service.getForStudy("s1", "adaptive", 10);
    expect(queue.map((q) => q.id)).toEqual(["due"]);
  });

  it("getForStudy respects the limit", () => {
    for (let i = 0; i < 5; i++) {
      seedQuestion(db, { id: `q${i}`, studySetId: "s1", type: "flashcard" });
    }
    expect(service.getForStudy("s1", "flashcard", 3)).toHaveLength(3);
  });

  it("getCountsByType delegates to the repository", () => {
    seedQuestion(db, { id: "q1", studySetId: "s1", type: "mcq" });
    seedQuestion(db, { id: "q2", studySetId: "s1", type: "freeResponse" });
    expect(service.getCountsByType("s1")).toEqual({
      flashcard: 0,
      mcq: 1,
      freeResponse: 1,
    });
  });

  it("setStarred, setHidden, updateQuestion and deleteQuestion mutate the question", () => {
    seedQuestion(db, { id: "q1", studySetId: "s1", front: "old" });

    service.setStarred("q1", true);
    service.setHidden("q1", true);
    const updated = service.updateQuestion("q1", { front: "new" });
    expect(updated?.front).toBe("new");
    expect(updated?.starred).toBe(true);
    expect(updated?.hidden).toBe(true);

    service.deleteQuestion("q1");
    expect(service.getAllForSet("s1")).toHaveLength(0);
  });
});
