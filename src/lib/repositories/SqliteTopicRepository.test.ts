import { describe, it, expect, beforeEach } from "vitest";
import type Database from "better-sqlite3";
import { createTestDb } from "@/test/createTestDb";
import { SqliteTopicRepository } from "./SqliteTopicRepository";
import {
  seedStudySet,
  seedTopic,
  seedQuestion,
  seedSession,
  seedAnswer,
} from "@/test/fixtures";

describe("SqliteTopicRepository", () => {
  let db: Database.Database;
  let repo: SqliteTopicRepository;

  beforeEach(() => {
    db = createTestDb();
    repo = new SqliteTopicRepository(db);
    seedStudySet(db, "s1");
  });

  it("creates a topic with its subtopics", () => {
    repo.createWithSubtopics({
      id: "t1",
      studySetId: "s1",
      name: "Routing",
      subtopics: [
        { id: "sub1", name: "BGP" },
        { id: "sub2", name: "OSPF" },
      ],
    });

    const topics = repo.getForSet("s1");
    expect(topics).toHaveLength(1);
    expect(topics[0].name).toBe("Routing");
    expect(topics[0].subtopics.map((s) => s.name).sort()).toEqual(["BGP", "OSPF"]);
  });

  it("getId resolves a topic id by name", () => {
    seedTopic(db, { id: "t1", studySetId: "s1", name: "Routing" });
    expect(repo.getId("s1", "Routing")).toBe("t1");
    expect(repo.getId("s1", "Nonexistent")).toBeNull();
  });

  it("updateProficiency computes the fraction of correct answers", () => {
    seedTopic(db, { id: "t1", studySetId: "s1", name: "T" });
    seedQuestion(db, { id: "q1", studySetId: "s1", topicId: "t1" });
    seedSession(db, { id: "ses1", studySetId: "s1" });
    seedAnswer(db, { id: "a1", sessionId: "ses1", questionId: "q1", isCorrect: 1 });
    seedAnswer(db, { id: "a2", sessionId: "ses1", questionId: "q1", isCorrect: 1 });
    seedAnswer(db, { id: "a3", sessionId: "ses1", questionId: "q1", isCorrect: 0 });
    seedAnswer(db, { id: "a4", sessionId: "ses1", questionId: "q1", isCorrect: 0 });

    repo.updateProficiency("t1");

    expect(repo.getForSet("s1")[0].proficiency).toBeCloseTo(0.5, 5);
  });
});
