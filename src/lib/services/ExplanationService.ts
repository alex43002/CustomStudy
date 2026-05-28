import type { IQuestionRepository } from "@/lib/repositories/interfaces";
import { explainAnswer } from "@/lib/ai/explain";
import type { AIUsage } from "@/lib/pricing";

export interface ExplanationOptions {
  /** Receives the AI usage so the route can report cost back to the client. */
  onUsage?: (usage: AIUsage) => void;
  /** Optional context — the learner's own answer; lets the AI address it. */
  studentAnswer?: string | null;
}

/**
 * Generates and caches per-question AI explanations.
 *
 * Reads/writes the `questions.explanation` cache column so repeat clicks on
 * "Explain why" cost nothing. The route layer decides whether to call
 * `getCached` first (cheap path) or `generateAndSave` (charges the user).
 */
export class ExplanationService {
  constructor(private readonly questions: IQuestionRepository) {}

  /** Returns the cached explanation for a question, or null if none yet. */
  getCached(questionId: string): string | null {
    return this.questions.getExplanation(questionId);
  }

  /**
   * Always generates a fresh explanation — call `getCached` first if you
   * want to avoid the AI cost on a repeat click. Persists the result.
   */
  async generateAndSave(
    questionId: string,
    options: ExplanationOptions = {}
  ): Promise<{ explanation: string }> {
    const question = this.questions.getById(questionId);
    if (!question) throw new Error(`Question not found: ${questionId}`);

    const { explanation } = await explainAnswer(
      {
        question: question.front,
        modelAnswer: question.back,
        type: question.type,
        options: question.type === "mcq" ? question.options : null,
        studentAnswer: options.studentAnswer ?? null,
      },
      { onUsage: options.onUsage }
    );

    this.questions.setExplanation(questionId, explanation);
    return { explanation };
  }
}
