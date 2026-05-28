import { describe, it, expect, beforeEach } from "vitest";
import type Database from "better-sqlite3";
import { createTestDb } from "@/test/createTestDb";
import { SqliteStatsRepository } from "./SqliteStatsRepository";
import {
  seedStudySet,
  seedTopic,
  seedQuestion,
  seedSession,
  seedAnswer,
} from "@/test/fixtures";

describe("SqliteStatsRepository", () => {
  let db: Database.Database;
  let repo: SqliteStatsRepository;

  beforeEach(() => {
    db = createTestDb();
    repo = new SqliteStatsRepository(db);
    seedStudySet(db, "s1");
  });

  it("getScoreTrend returns completed, scored sessions in chronological order", () => {
    seedSession(db, { id: "later", studySetId: "s1", completedAt: 5000, score: 90 });
    seedSession(db, { id: "earlier", studySetId: "s1", completedAt: 1000, score: 60 });
    seedSession(db, { id: "open", studySetId: "s1", completedAt: null });

    const trend = repo.getScoreTrend("s1");
    expect(trend.map((p) => p.sessionId)).toEqual(["earlier", "later"]);
    expect(trend[0].score).toBe(60);
  });

  it("getTopicAccuracy reports proficiency and question count per topic", () => {
    seedTopic(db, { id: "t1", studySetId: "s1", name: "BGP", proficiency: 0.7 });
    seedQuestion(db, { id: "q1", studySetId: "s1", topicId: "t1" });
    seedQuestion(db, { id: "q2", studySetId: "s1", topicId: "t1" });

    const accuracy = repo.getTopicAccuracy("s1");
    expect(accuracy).toHaveLength(1);
    expect(accuracy[0]).toMatchObject({
      topicName: "BGP",
      proficiency: 0.7,
      questionCount: 2,
    });
  });

  it("getCompletedSessionTimes returns completion timestamps ascending", () => {
    seedSession(db, { id: "a", studySetId: "s1", completedAt: 3000 });
    seedSession(db, { id: "b", studySetId: "s1", completedAt: 1000 });
    seedSession(db, { id: "open", studySetId: "s1", completedAt: null });

    expect(repo.getCompletedSessionTimes("s1")).toEqual([1000, 3000]);
  });

  it("getTotalQuestionsAnswered counts answers across all sessions", () => {
    seedQuestion(db, { id: "q1", studySetId: "s1" });
    seedSession(db, { id: "ses1", studySetId: "s1" });
    seedAnswer(db, { id: "a1", sessionId: "ses1", questionId: "q1" });
    seedAnswer(db, { id: "a2", sessionId: "ses1", questionId: "q1" });

    expect(repo.getTotalQuestionsAnswered("s1")).toBe(2);
  });
});
