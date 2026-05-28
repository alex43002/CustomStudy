import { nanoid } from "nanoid";
import type {
  IStudySetRepository,
  ITopicRepository,
  IQuestionRepository,
} from "@/lib/repositories/interfaces";
import type {
  StudySet,
  StudySetWithStats,
  GeneratedTopic,
  GeneratedQuestion,
} from "@/types";

interface GeneratedContent {
  topics: GeneratedTopic[];
  questions: GeneratedQuestion[];
}

export class StudySetService {
  constructor(
    private readonly studySets: IStudySetRepository,
    private readonly topics: ITopicRepository,
    private readonly questions: IQuestionRepository
  ) {}

  getAllSets(): StudySetWithStats[] {
    return this.studySets.getAll();
  }

  getSetWithStats(id: string): StudySetWithStats | null {
    return this.studySets.getWithStats(id);
  }

  /** Creates a new study set and persists its generated topics and questions. */
  createSet(data: {
    name: string;
    description: string;
    sourceText: string;
    topics: GeneratedTopic[];
    questions: GeneratedQuestion[];
  }): StudySet {
    const setId = nanoid(10);
    const studySet = this.studySets.create({
      id: setId,
      name: data.name,
      description: data.description,
      sourceText: data.sourceText,
    });

    this.persistContent(setId, data);
    return studySet;
  }

  /**
   * Appends newly generated material to an existing set.
   * Existing questions and their SM-2 progress are untouched; topics are
   * merged by name so new questions attach to existing topics where possible.
   */
  expandSet(
    id: string,
    data: { sourceText: string } & GeneratedContent
  ): void {
    this.persistContent(id, data);
    this.studySets.appendSourceText(id, data.sourceText);
    this.studySets.touch(id);
  }

  deleteSet(id: string): void {
    this.studySets.delete(id);
  }

  setFavorite(id: string, isFavorite: boolean): void {
    this.studySets.setFavorite(id, isFavorite);
  }

  setTags(id: string, names: string[]): void {
    this.studySets.setTags(id, names);
  }

  listAllTags(): { name: string; count: number }[] {
    return this.studySets.listAllTags();
  }

  /** Inserts topics (merging by name) and questions for a set. */
  private persistContent(setId: string, content: GeneratedContent): void {
    const topicIdByName = new Map<string, string>();

    for (const topic of content.topics ?? []) {
      const existingId = this.topics.getId(setId, topic.name);
      if (existingId) {
        topicIdByName.set(topic.name, existingId);
        continue;
      }
      const topicId = nanoid(10);
      topicIdByName.set(topic.name, topicId);
      this.topics.createWithSubtopics({
        id: topicId,
        studySetId: setId,
        name: topic.name,
        subtopics: topic.subtopics.map((s) => ({ id: nanoid(10), name: s })),
      });
    }

    for (const q of content.questions ?? []) {
      this.questions.create({
        id: nanoid(10),
        studySetId: setId,
        topicId: topicIdByName.get(q.topicName) ?? null,
        type: q.type,
        front: q.front,
        back: q.back,
        options: q.options ?? [],
        difficulty: q.difficulty,
      });
    }
  }
}
