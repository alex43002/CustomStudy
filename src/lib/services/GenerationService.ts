import { generateQuestions, type GenerateQuestionsOptions } from "@/lib/ai/generate";
import type { GenerationResult } from "@/types";

export class GenerationService {
  /**
   * Generates study questions from source material via a single Claude call.
   * Returns the parsed result; throws a human-readable error on failure.
   */
  generateQuestions(
    options: GenerateQuestionsOptions
  ): Promise<GenerationResult> {
    return generateQuestions(options);
  }
}
