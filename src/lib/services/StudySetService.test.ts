import { describe, it, expect, beforeEach } from "vitest";
import type Database from "better-sqlite3";
import { createTestDb } from "@/test/createTestDb";
import { StudySetService } from "./StudySetService";
import { SqliteStudySetRepository } from "@/lib/repositories/SqliteStudySetRepository";
import { SqliteTopicRepository } from "@/lib/repositories/SqliteTopicRepository";
import { SqliteQuestionRepository } from "@/lib/repositories/SqliteQuestionRepository";
import type { GeneratedTopic, GeneratedQuestion } from "@/types";

const topics: GeneratedTopic[] = [
  { name: "BGP", subtopics: ["AS path", "route selection"] },
];
const questions: GeneratedQuestion[] = [
  {
    type: "flashcard",
    front: "BGP port?",
    back: "179",
    options: null,
    topicName: "BGP",
    difficulty: 1,
  },
];

describe("StudySetService", () => {
  let db: Database.Database;
  let service: StudySetService;
  let topicRepo: SqliteTopicRepository;
  let questionRepo: SqliteQuestionRepository;

  beforeEach(() => {
    db = createTestDb();
    topicRepo = new SqliteTopicRepository(db);
    questionRepo = new SqliteQuestionRepository(db);
    service = new StudySetService(
      new SqliteStudySetRepository(db),
      topicRepo,
      questionRepo
    );
  });

  it("createSet persists the set, its topics, and its questions", () => {
    const set = service.createSet({
      name: "Networking",
      description: "desc",
      sourceText: "source",
      topics,
      questions,
    });

    expect(set.name).toBe("Networking");
    expect(topicRepo.getForSet(set.id)).toHaveLength(1);
    const qs = questionRepo.getAllForSet(set.id);
    expect(qs).toHaveLength(1);
    expect(qs[0].front).toBe("BGP port?");
  });

  it("createSet links each question to its named topic", () => {
    const set = service.createSet({
      name: "N",
      description: "",
      sourceText: "s",
      topics,
      questions,
    });
    const topicId = topicRepo.getId(set.id, "BGP");
    expect(questionRepo.getAllForSet(set.id)[0].topicId).toBe(topicId);
  });

  it("expandSet appends questions and reuses an existing topic by name", () => {
    const set = service.createSet({
      name: "N",
      description: "",
      sourceText: "original",
      topics,
      questions,
    });
    const originalTopicId = topicRepo.getId(set.id, "BGP");

    service.expandSet(set.id, {
      sourceText: "new material",
      topics: [
        { name: "BGP", subtopics: ["communities"] }, // existing — must be reused
        { name: "OSPF", subtopics: ["areas"] }, // new
      ],
      questions: [
        {
          type: "mcq",
          front: "OSPF area 0?",
          back: "Backbone",
          options: ["Backbone", "Stub", "NSSA", "Totally stubby"],
          topicName: "OSPF",
          difficulty: 2,
        },
      ],
    });

    // BGP topic not duplicated
    expect(topicRepo.getId(set.id, "BGP")).toBe(originalTopicId);
    expect(topicRepo.getForSet(set.id)).toHaveLength(2); // BGP + OSPF
    // Question appended, existing one kept
    expect(questionRepo.getAllForSet(set.id)).toHaveLength(2);
  });

  it("expandSet appends to the set's source text", () => {
    const set = service.createSet({
      name: "N",
      description: "",
      sourceText: "original",
      topics: [],
      questions: [],
    });
    service.expandSet(set.id, {
      sourceText: "appended material",
      topics: [],
      questions: [],
    });

    const updated = service.getSetWithStats(set.id);
    expect(updated?.sourceText).toContain("original");
    expect(updated?.sourceText).toContain("appended material");
  });

  it("deleteSet removes the study set", () => {
    const set = service.createSet({
      name: "N",
      description: "",
      sourceText: "s",
      topics: [],
      questions: [],
    });
    service.deleteSet(set.id);
    expect(service.getSetWithStats(set.id)).toBeNull();
  });
});
