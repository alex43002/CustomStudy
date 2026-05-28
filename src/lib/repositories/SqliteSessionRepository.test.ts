import { describe, it, expect, beforeEach } from "vitest";
import type Database from "better-sqlite3";
import { createTestDb } from "@/test/createTestDb";
import { SqliteSessionRepository } from "./SqliteSessionRepository";
import { seedStudySet, seedQuestion, seedSession } from "@/test/fixtures";

describe("SqliteSessionRepository", () => {
  let db: Database.Database;
  let repo: SqliteSessionRepository;

  beforeEach(() => {
    db = createTestDb();
    repo = new SqliteSessionRepository(db);
    seedStudySet(db, "s1");
  });

  it("creates a session", () => {
    const session = repo.create({
      id: "ses1",
      studySetId: "s1",
      type: "mcq",
      questionCount: 10,
    });
    expect(session.id).toBe("ses1");
    expect(session.type).toBe("mcq");
    expect(session.completedAt).toBeNull();
  });

  it("completes a session, persisting score and answers", () => {
    seedQuestion(db, { id: "q1", studySetId: "s1" });
    seedQuestion(db, { id: "q2", studySetId: "s1" });
    repo.create({ id: "ses1", studySetId: "s1", type: "mcq", questionCount: 2 });

    repo.complete("ses1", 75, [
      {
        id: "a1",
        questionId: "q1",
        userAnswer: "x",
        isCorrect: true,
        score: 100,
        feedback: null,
        timeSpent: 1000,
        criteria: null,
      },
      {
        id: "a2",
        questionId: "q2",
        userAnswer: "y",
        isCorrect: false,
        score: 50,
        feedback: "close",
        timeSpent: 2000,
        criteria: [
          { name: "Accuracy", points: 20, max: 40 },
          { name: "Completeness", points: 15, max: 30 },
          { name: "Terminology", points: 10, max: 20 },
          { name: "Depth", points: 5, max: 10 },
        ],
      },
    ]);

    const session = repo.getById("ses1");
    expect(session?.score).toBe(75);
    expect(session?.completedAt).not.toBeNull();

    const answers = repo.getAnswers("ses1");
    expect(answers).toHaveLength(2);
    expect(answers[0].isCorrect).toBe(true);
    expect(answers[0].criteria).toBeNull();
    expect(answers[1].feedback).toBe("close");
    expect(answers[1].criteria).toEqual([
      { name: "Accuracy", points: 20, max: 40 },
      { name: "Completeness", points: 15, max: 30 },
      { name: "Terminology", points: 10, max: 20 },
      { name: "Depth", points: 5, max: 10 },
    ]);
  });

  it("getRecent returns only completed sessions, newest first", () => {
    seedSession(db, { id: "old", studySetId: "s1", completedAt: 1000, score: 50 });
    seedSession(db, { id: "new", studySetId: "s1", completedAt: 9000, score: 80 });
    seedSession(db, { id: "open", studySetId: "s1", completedAt: null });

    const recent = repo.getRecent("s1", 10);
    expect(recent.map((s) => s.id)).toEqual(["new", "old"]);
  });
});
