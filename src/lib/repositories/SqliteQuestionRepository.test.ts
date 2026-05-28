import { describe, it, expect, beforeEach } from "vitest";
import type Database from "better-sqlite3";
import { createTestDb } from "@/test/createTestDb";
import { SqliteQuestionRepository } from "./SqliteQuestionRepository";
import { seedStudySet, seedTopic, seedQuestion } from "@/test/fixtures";
import { sm2Update } from "@/lib/sm2";

describe("SqliteQuestionRepository", () => {
  let db: Database.Database;
  let repo: SqliteQuestionRepository;

  beforeEach(() => {
    db = createTestDb();
    repo = new SqliteQuestionRepository(db);
    seedStudySet(db, "s1");
  });

  it("creates and retrieves a question", () => {
    repo.create({
      id: "q1",
      studySetId: "s1",
      topicId: null,
      type: "mcq",
      front: "Q?",
      back: "B",
      options: ["A", "B", "C", "D"],
      difficulty: 3,
    });
    const q = repo.getById("q1");
    expect(q?.front).toBe("Q?");
    expect(q?.options).toEqual(["A", "B", "C", "D"]);
  });

  it("getForSet excludes hidden questions", () => {
    seedQuestion(db, { id: "q1", studySetId: "s1", type: "flashcard" });
    seedQuestion(db, { id: "q2", studySetId: "s1", type: "flashcard", hidden: 1 });

    const visible = repo.getForSet("s1", "flashcard");
    expect(visible).toHaveLength(1);
    expect(visible[0].id).toBe("q1");
  });

  it("getForSet filters by type", () => {
    seedQuestion(db, { id: "q1", studySetId: "s1", type: "flashcard" });
    seedQuestion(db, { id: "q2", studySetId: "s1", type: "mcq" });

    expect(repo.getForSet("s1", "mcq")).toHaveLength(1);
    expect(repo.getForSet("s1", "mcq")[0].id).toBe("q2");
  });

  it("getAdaptiveQueue returns new and due cards, ordered by next_review", () => {
    const past = Date.now() - 100_000;
    seedQuestion(db, { id: "new", studySetId: "s1", nextReview: 0 });
    seedQuestion(db, { id: "due", studySetId: "s1", nextReview: past });
    seedQuestion(db, { id: "future", studySetId: "s1", nextReview: Date.now() + 9_999_999 });

    const queue = repo.getAdaptiveQueue("s1", 10);
    const ids = queue.map((q) => q.id);
    expect(ids).toContain("new");
    expect(ids).toContain("due");
    expect(ids).not.toContain("future");
    expect(ids[0]).toBe("new"); // next_review 0 sorts first
  });

  it("getAdaptiveQueue excludes hidden questions", () => {
    seedQuestion(db, { id: "q1", studySetId: "s1", nextReview: 0 });
    seedQuestion(db, { id: "q2", studySetId: "s1", nextReview: 0, hidden: 1 });
    expect(repo.getAdaptiveQueue("s1", 10)).toHaveLength(1);
  });

  it("getAllForSet includes hidden questions and joins the topic name", () => {
    seedTopic(db, { id: "t1", studySetId: "s1", name: "BGP" });
    seedQuestion(db, { id: "q1", studySetId: "s1", topicId: "t1" });
    seedQuestion(db, { id: "q2", studySetId: "s1", hidden: 1 });

    const all = repo.getAllForSet("s1");
    expect(all).toHaveLength(2);
    expect(all.find((q) => q.id === "q1")?.topicName).toBe("BGP");
  });

  it("getCountsByType excludes hidden questions", () => {
    seedQuestion(db, { id: "q1", studySetId: "s1", type: "mcq" });
    seedQuestion(db, { id: "q2", studySetId: "s1", type: "mcq", hidden: 1 });
    seedQuestion(db, { id: "q3", studySetId: "s1", type: "flashcard" });

    const counts = repo.getCountsByType("s1");
    expect(counts).toEqual({ flashcard: 1, mcq: 1, freeResponse: 0 });
  });

  it("updates question fields", () => {
    seedQuestion(db, { id: "q1", studySetId: "s1", front: "old", difficulty: 1 });
    repo.update("q1", { front: "new", difficulty: 5 });

    const q = repo.getById("q1");
    expect(q?.front).toBe("new");
    expect(q?.difficulty).toBe(5);
  });

  it("toggles starred and hidden flags", () => {
    seedQuestion(db, { id: "q1", studySetId: "s1" });
    repo.setStarred("q1", true);
    repo.setHidden("q1", true);

    const q = repo.getById("q1");
    expect(q?.starred).toBe(true);
    expect(q?.hidden).toBe(true);
  });

  it("deletes a question", () => {
    seedQuestion(db, { id: "q1", studySetId: "s1" });
    repo.delete("q1");
    expect(repo.getById("q1")).toBeNull();
  });

  it("persists SM-2 scheduling fields", () => {
    seedQuestion(db, { id: "q1", studySetId: "s1" });
    const result = sm2Update(5, 2.5, 6, 2);
    repo.updateSM2("q1", result);

    const q = repo.getById("q1");
    expect(q?.interval).toBe(result.interval);
    expect(q?.repetitions).toBe(result.repetitions);
    expect(q?.easeFactor).toBeCloseTo(result.easeFactor, 5);
    expect(q?.nextReview).toBe(result.nextReview);
  });
});
