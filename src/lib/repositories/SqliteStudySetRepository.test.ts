import { describe, it, expect, beforeEach } from "vitest";
import type Database from "better-sqlite3";
import { createTestDb } from "@/test/createTestDb";
import { SqliteStudySetRepository } from "./SqliteStudySetRepository";
import { seedStudySet, seedTopic, seedQuestion, seedSession } from "@/test/fixtures";

describe("SqliteStudySetRepository", () => {
  let db: Database.Database;
  let repo: SqliteStudySetRepository;

  beforeEach(() => {
    db = createTestDb();
    repo = new SqliteStudySetRepository(db);
  });

  it("creates and retrieves a study set", () => {
    const created = repo.create({
      id: "s1",
      name: "Networking",
      description: "desc",
      sourceText: "source",
    });
    expect(created.name).toBe("Networking");

    const fetched = repo.getById("s1");
    expect(fetched?.name).toBe("Networking");
    expect(fetched?.sourceText).toBe("source");
  });

  it("getById returns null for an unknown id", () => {
    expect(repo.getById("missing")).toBeNull();
  });

  it("computes aggregate stats in getWithStats", () => {
    seedStudySet(db, "s1");
    seedTopic(db, { id: "t1", studySetId: "s1", name: "Topic A", proficiency: 0.8 });
    seedTopic(db, { id: "t2", studySetId: "s1", name: "Topic B", proficiency: 0.2 });
    seedQuestion(db, { id: "q1", studySetId: "s1", topicId: "t1" });
    seedQuestion(db, { id: "q2", studySetId: "s1", topicId: "t2" });
    seedSession(db, { id: "ses1", studySetId: "s1", completedAt: Date.now(), score: 70 });

    const stats = repo.getWithStats("s1");
    expect(stats?.questionCount).toBe(2);
    expect(stats?.topicCount).toBe(2);
    expect(stats?.sessionCount).toBe(1);
    expect(stats?.avgProficiency).toBeCloseTo(0.5, 5);
  });

  it("lists topics with proficiency below 0.4 as weak topics", () => {
    seedStudySet(db, "s1");
    seedTopic(db, { id: "t1", studySetId: "s1", name: "Strong", proficiency: 0.9 });
    seedTopic(db, { id: "t2", studySetId: "s1", name: "Weak", proficiency: 0.1 });

    const stats = repo.getWithStats("s1");
    expect(stats?.weakTopics).toEqual(["Weak"]);
  });

  it("getAll orders by most recently updated", () => {
    repo.create({ id: "a", name: "First", description: "", sourceText: "x" });
    repo.create({ id: "b", name: "Second", description: "", sourceText: "x" });
    repo.touch("a"); // bump "a" to most recent

    const all = repo.getAll();
    expect(all[0].id).toBe("a");
  });

  it("appendSourceText concatenates onto the existing source", () => {
    repo.create({ id: "s1", name: "S", description: "", sourceText: "original" });
    repo.appendSourceText("s1", "appended");

    const set = repo.getById("s1");
    expect(set?.sourceText).toContain("original");
    expect(set?.sourceText).toContain("appended");
  });

  it("getReadingGuide returns null before a guide is stored", () => {
    seedStudySet(db, "s1");
    expect(repo.getReadingGuide("s1")).toBeNull();
  });

  it("setReadingGuide stores and retrieves the guide JSON", () => {
    seedStudySet(db, "s1");
    repo.setReadingGuide("s1", '{"overview":"x"}');
    expect(repo.getReadingGuide("s1")).toBe('{"overview":"x"}');
  });

  it("setReadingGuide leaves updated_at unchanged", () => {
    seedStudySet(db, "s1");
    const updatedAt = () =>
      (
        db
          .prepare("SELECT updated_at AS u FROM study_sets WHERE id = ?")
          .get("s1") as { u: number }
      ).u;
    const before = updatedAt();
    repo.setReadingGuide("s1", "{}");
    expect(updatedAt()).toBe(before);
  });

  it("deletes a study set and cascades to its questions", () => {
    seedStudySet(db, "s1");
    seedQuestion(db, { id: "q1", studySetId: "s1" });
    repo.delete("s1");

    expect(repo.getById("s1")).toBeNull();
    const remaining = db
      .prepare("SELECT COUNT(*) AS c FROM questions WHERE study_set_id = ?")
      .get("s1") as { c: number };
    expect(remaining.c).toBe(0);
  });
});
