import { describe, it, expect, beforeEach } from "vitest";
import type Database from "better-sqlite3";
import { createTestDb } from "@/test/createTestDb";
import { SessionService } from "./SessionService";
import { SqliteSessionRepository } from "@/lib/repositories/SqliteSessionRepository";
import { SqliteQuestionRepository } from "@/lib/repositories/SqliteQuestionRepository";
import { SqliteTopicRepository } from "@/lib/repositories/SqliteTopicRepository";
import { SqliteStudySetRepository } from "@/lib/repositories/SqliteStudySetRepository";
import { seedStudySet, seedTopic, seedQuestion } from "@/test/fixtures";
import type { SessionAnswer } from "@/types";

describe("SessionService", () => {
  let db: Database.Database;
  let service: SessionService;
  let questionRepo: SqliteQuestionRepository;
  let topicRepo: SqliteTopicRepository;

  beforeEach(() => {
    db = createTestDb();
    questionRepo = new SqliteQuestionRepository(db);
    topicRepo = new SqliteTopicRepository(db);
    service = new SessionService(
      new SqliteSessionRepository(db),
      questionRepo,
      topicRepo,
      new SqliteStudySetRepository(db)
    );
    seedStudySet(db, "s1");
  });

  it("createSession creates a session with a generated id", () => {
    const session = service.createSession({
      studySetId: "s1",
      type: "mcq",
      questionCount: 5,
    });
    expect(session.id).toBeTruthy();
    expect(session.studySetId).toBe("s1");
  });

  it("completeSession scores the session and counts correct answers", () => {
    seedQuestion(db, { id: "q1", studySetId: "s1" });
    seedQuestion(db, { id: "q2", studySetId: "s1" });
    const session = service.createSession({
      studySetId: "s1",
      type: "mcq",
      questionCount: 2,
    });

    const answers: SessionAnswer[] = [
      { questionId: "q1", userAnswer: "a", isCorrect: true, score: 100, feedback: null, timeSpent: 1000, criteria: null },
      { questionId: "q2", userAnswer: "b", isCorrect: false, score: 0, feedback: null, timeSpent: 1000, criteria: null },
    ];
    const result = service.completeSession(session.id, answers);

    expect(result?.score).toBe(50);
    expect(result?.correctCount).toBe(1);
    expect(result?.totalAnswers).toBe(2);
    expect(result?.answers).toHaveLength(2);
  });

  it("completeSession applies SM-2 scheduling to answered questions", () => {
    seedQuestion(db, { id: "q1", studySetId: "s1", nextReview: 0 });
    const session = service.createSession({
      studySetId: "s1",
      type: "flashcard",
      questionCount: 1,
    });

    service.completeSession(session.id, [
      { questionId: "q1", userAnswer: "easy", isCorrect: true, score: 100, feedback: null, timeSpent: 1000, criteria: null },
    ]);

    const q = questionRepo.getById("q1");
    expect(q?.nextReview).toBeGreaterThan(Date.now());
    expect(q?.repetitions).toBe(1);
  });

  it("completeSession recomputes proficiency for affected topics", () => {
    seedTopic(db, { id: "t1", studySetId: "s1", name: "T", proficiency: 0 });
    seedQuestion(db, { id: "q1", studySetId: "s1", topicId: "t1" });
    const session = service.createSession({
      studySetId: "s1",
      type: "mcq",
      questionCount: 1,
    });

    service.completeSession(session.id, [
      { questionId: "q1", userAnswer: "a", isCorrect: true, score: 100, feedback: null, timeSpent: 1000, criteria: null },
    ]);

    expect(topicRepo.getForSet("s1")[0].proficiency).toBeCloseTo(1, 5);
  });

  it("completeSession returns null for an unknown session", () => {
    expect(service.completeSession("missing", [])).toBeNull();
  });

  it("getSession returns the session with its answers", () => {
    seedQuestion(db, { id: "q1", studySetId: "s1" });
    const session = service.createSession({
      studySetId: "s1",
      type: "mcq",
      questionCount: 1,
    });
    service.completeSession(session.id, [
      { questionId: "q1", userAnswer: "a", isCorrect: true, score: 100, feedback: null, timeSpent: 1000, criteria: null },
    ]);

    const fetched = service.getSession(session.id);
    expect(fetched?.session.id).toBe(session.id);
    expect(fetched?.answers).toHaveLength(1);
  });
});
