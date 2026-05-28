import { nanoid } from "nanoid";
import type {
  ISessionRepository,
  IQuestionRepository,
  ITopicRepository,
  IStudySetRepository,
  PersistedAnswer,
} from "@/lib/repositories/interfaces";
import type { StudySession, Answer, SessionAnswer, SessionType } from "@/types";
import { sm2Update, scoreToQuality } from "@/lib/sm2";

export interface SessionResult {
  sessionId: string;
  score: number;
  correctCount: number;
  totalAnswers: number;
  answers: Answer[];
}

/** Per-set breakdown of a cross-set review session. */
export interface PerSetResult {
  studySetId: string;
  studySetName: string;
  sessionId: string;
  score: number;
  correctCount: number;
  totalAnswers: number;
}

export interface CrossSetReviewResult {
  totalScore: number;
  totalCorrect: number;
  totalAnswers: number;
  perSet: PerSetResult[];
  /** Flattened answers (with criteria etc.) for the score screen. */
  answers: Answer[];
}

export class SessionService {
  constructor(
    private readonly sessions: ISessionRepository,
    private readonly questions: IQuestionRepository,
    private readonly topics: ITopicRepository,
    private readonly studySets: IStudySetRepository
  ) {}

  createSession(data: {
    studySetId: string;
    type: SessionType;
    questionCount: number;
  }): StudySession {
    return this.sessions.create({
      id: nanoid(10),
      studySetId: data.studySetId,
      type: data.type,
      questionCount: data.questionCount,
    });
  }

  getSession(sessionId: string): { session: StudySession; answers: Answer[] } | null {
    const session = this.sessions.getById(sessionId);
    if (!session) return null;
    return { session, answers: this.sessions.getAnswers(sessionId) };
  }

  /**
   * Completes a session: persists answers, applies SM-2 scheduling to every
   * answered question, recomputes proficiency for affected topics, and bumps
   * the study set's updated_at. Returns a scored summary.
   */
  completeSession(
    sessionId: string,
    answers: SessionAnswer[]
  ): SessionResult | null {
    const session = this.sessions.getById(sessionId);
    if (!session) return null;

    const total = answers.length;
    const correctCount = answers.filter((a) => a.isCorrect).length;
    const effectiveScore = (a: SessionAnswer): number =>
      a.score ?? (a.isCorrect ? 100 : 0);
    const score =
      total > 0
        ? Math.round(
            answers.reduce((sum, a) => sum + effectiveScore(a), 0) / total
          )
        : 0;

    const persisted: PersistedAnswer[] = answers.map((a) => ({
      id: nanoid(10),
      questionId: a.questionId,
      userAnswer: a.userAnswer,
      isCorrect: a.isCorrect,
      score: a.score,
      feedback: a.feedback,
      timeSpent: a.timeSpent,
      criteria: a.criteria ?? null,
    }));
    this.sessions.complete(sessionId, score, persisted);

    // Apply SM-2 scheduling and gather affected topics.
    const affectedTopicIds = new Set<string>();
    for (const a of answers) {
      const question = this.questions.getById(a.questionId);
      if (!question) continue;

      const quality = scoreToQuality(effectiveScore(a));
      this.questions.updateSM2(
        question.id,
        sm2Update(
          quality,
          question.easeFactor,
          question.interval,
          question.repetitions
        )
      );
      if (question.topicId) affectedTopicIds.add(question.topicId);
    }

    for (const topicId of affectedTopicIds) {
      this.topics.updateProficiency(topicId);
    }
    this.studySets.touch(session.studySetId);

    return {
      sessionId,
      score,
      correctCount,
      totalAnswers: total,
      answers: this.sessions.getAnswers(sessionId),
    };
  }

  /**
   * Completes a cross-set daily review by splitting the answers into per-set
   * mini-sessions. Each set gets its own `study_sessions` row (type "adaptive")
   * with the answers that belong to its questions, so per-set stats / progress
   * accurately reflect the work. Without this split we'd need a nullable
   * `study_set_id` — the schema disallows it.
   */
  completeCrossSetReview(answers: SessionAnswer[]): CrossSetReviewResult {
    type Bucket = { studySetId: string; studySetName: string; entries: SessionAnswer[] };
    const buckets = new Map<string, Bucket>();
    for (const a of answers) {
      const q = this.questions.getById(a.questionId);
      if (!q) continue;
      const key = q.studySetId;
      let bucket = buckets.get(key);
      if (!bucket) {
        const set = this.studySets.getById(key);
        bucket = {
          studySetId: key,
          studySetName: set?.name ?? "Unknown set",
          entries: [],
        };
        buckets.set(key, bucket);
      }
      bucket.entries.push(a);
    }

    const perSet: PerSetResult[] = [];
    const allAnswers: Answer[] = [];
    let totalCorrect = 0;
    let totalAnswers = 0;
    let weightedScore = 0;

    for (const bucket of buckets.values()) {
      const session = this.sessions.create({
        id: nanoid(10),
        studySetId: bucket.studySetId,
        type: "adaptive",
        questionCount: bucket.entries.length,
      });
      // Reuse the same completion mechanics as a single-set session.
      const result = this.completeSession(session.id, bucket.entries);
      if (!result) continue;

      perSet.push({
        studySetId: bucket.studySetId,
        studySetName: bucket.studySetName,
        sessionId: session.id,
        score: result.score,
        correctCount: result.correctCount,
        totalAnswers: result.totalAnswers,
      });
      allAnswers.push(...result.answers);
      totalCorrect += result.correctCount;
      totalAnswers += result.totalAnswers;
      weightedScore += result.score * result.totalAnswers;
    }

    const totalScore =
      totalAnswers > 0 ? Math.round(weightedScore / totalAnswers) : 0;

    return { totalScore, totalCorrect, totalAnswers, perSet, answers: allAnswers };
  }
}
