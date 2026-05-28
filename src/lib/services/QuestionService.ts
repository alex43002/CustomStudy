import { nanoid } from "nanoid";
import type { IQuestionRepository, UpdateQuestionData } from "@/lib/repositories/interfaces";
import type { Question, QuestionType, SessionType } from "@/types";

export interface NewQuestionData {
  type: QuestionType;
  topicId: string | null;
  front: string;
  back: string;
  options: string[];
  difficulty: 1 | 2 | 3 | 4 | 5;
}

export class QuestionService {
  constructor(private readonly questions: IQuestionRepository) {}

  /** Creates a single manually-authored question. */
  addQuestion(studySetId: string, data: NewQuestionData): Question {
    const id = nanoid(10);
    this.questions.create({
      id,
      studySetId,
      topicId: data.topicId,
      type: data.type,
      front: data.front,
      back: data.back,
      options: data.options,
      difficulty: data.difficulty,
    });
    return this.questions.getById(id)!;
  }

  /** Returns the question set for a study session, respecting the mode. */
  getForStudy(studySetId: string, mode: SessionType, limit: number): Question[] {
    if (mode === "adaptive") {
      return this.questions.getAdaptiveQueue(studySetId, limit);
    }
    const type: QuestionType =
      mode === "mcq" ? "mcq" : mode === "freeResponse" ? "freeResponse" : "flashcard";
    return this.questions.getForSet(studySetId, type).slice(0, limit);
  }

  /** Every question in a set, including hidden — for the question bank browser. */
  getAllForSet(studySetId: string): Question[] {
    return this.questions.getAllForSet(studySetId);
  }

  getCountsByType(studySetId: string) {
    return this.questions.getCountsByType(studySetId);
  }

  updateQuestion(id: string, data: UpdateQuestionData): Question | null {
    this.questions.update(id, data);
    return this.questions.getById(id);
  }

  setStarred(id: string, starred: boolean): void {
    this.questions.setStarred(id, starred);
  }

  setHidden(id: string, hidden: boolean): void {
    this.questions.setHidden(id, hidden);
  }

  deleteQuestion(id: string): void {
    this.questions.delete(id);
  }

  /** Cross-set "due today" queue across every study set. */
  getDueQueue(limit: number): Question[] {
    return this.questions.getDueAcrossSets(Date.now(), limit);
  }

  /** Counts due questions across all sets — for the dashboard pill. */
  getDueSummary(): { total: number; setCount: number } {
    return this.questions.countDueAcrossSets(Date.now());
  }
}
