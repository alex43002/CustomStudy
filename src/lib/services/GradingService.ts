import { gradeAnswers, type GradeAnswersOptions } from "@/lib/ai/grade";
import type { GradeRequest, GradeResult } from "@/types";

export class GradingService {
  /**
   * Grades a batch of free-response answers against their model answers
   * using the rubric-based AI grader. `options.onUsage` (if provided) receives
   * the exact post-call cost so the route can echo it to the client.
   */
  async grade(
    answers: GradeRequest[],
    options: GradeAnswersOptions = {}
  ): Promise<GradeResult[]> {
    return gradeAnswers(answers, options);
  }
}
