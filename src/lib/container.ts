import { getDb } from "./db";
import { SqliteStudySetRepository } from "./repositories/SqliteStudySetRepository";
import { SqliteTopicRepository } from "./repositories/SqliteTopicRepository";
import { SqliteQuestionRepository } from "./repositories/SqliteQuestionRepository";
import { SqliteSessionRepository } from "./repositories/SqliteSessionRepository";
import { SqliteStatsRepository } from "./repositories/SqliteStatsRepository";
import { SqliteLogRepository } from "./repositories/SqliteLogRepository";

import { StudySetService } from "./services/StudySetService";
import { SessionService } from "./services/SessionService";
import { QuestionService } from "./services/QuestionService";
import { GenerationService } from "./services/GenerationService";
import { GradingService } from "./services/GradingService";
import { StatsService } from "./services/StatsService";
import { ReadingGuideService } from "./services/ReadingGuideService";
import { LogReaderService } from "./services/LogReaderService";
import { ExplanationService } from "./services/ExplanationService";

/**
 * Composition root. Repositories are instantiated once and injected into the
 * services that depend on them. Routes and server components import this
 * container and never touch repositories or the database directly.
 */
function buildContainer() {
  const db = getDb();
  const studySetRepo = new SqliteStudySetRepository(db);
  const topicRepo = new SqliteTopicRepository(db);
  const questionRepo = new SqliteQuestionRepository(db);
  const sessionRepo = new SqliteSessionRepository(db);
  const statsRepo = new SqliteStatsRepository(db);
  const logRepo = new SqliteLogRepository(db);

  return {
    studySetService: new StudySetService(studySetRepo, topicRepo, questionRepo),
    sessionService: new SessionService(
      sessionRepo,
      questionRepo,
      topicRepo,
      studySetRepo
    ),
    questionService: new QuestionService(questionRepo),
    generationService: new GenerationService(),
    gradingService: new GradingService(),
    statsService: new StatsService(statsRepo),
    readingGuideService: new ReadingGuideService(studySetRepo, topicRepo),
    logReaderService: new LogReaderService(logRepo),
    explanationService: new ExplanationService(questionRepo),
  };
}

declare global {
  // eslint-disable-next-line no-var
  var _customStudyContainer: ReturnType<typeof buildContainer> | undefined;
}

export const container =
  global._customStudyContainer ?? (global._customStudyContainer = buildContainer());
