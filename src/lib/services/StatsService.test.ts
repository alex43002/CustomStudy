import { describe, it, expect, vi, afterEach } from "vitest";
import { StatsService } from "./StatsService";
import type { IStatsRepository } from "@/lib/repositories/interfaces";
import type { ScoreTrendPoint, TopicAccuracy } from "@/types";

const DAY = 86_400_000;

/** Minimal in-memory IStatsRepository for precise control over inputs. */
class FakeStatsRepo implements IStatsRepository {
  constructor(
    private data: {
      scoreTrend?: ScoreTrendPoint[];
      topicAccuracy?: TopicAccuracy[];
      sessionTimes?: number[];
      totalQuestions?: number;
    }
  ) {}
  getScoreTrend() {
    return this.data.scoreTrend ?? [];
  }
  getTopicAccuracy() {
    return this.data.topicAccuracy ?? [];
  }
  getCompletedSessionTimes() {
    return this.data.sessionTimes ?? [];
  }
  getTotalQuestionsAnswered() {
    return this.data.totalQuestions ?? 0;
  }
}

function freezeToday(): number {
  vi.useFakeTimers();
  const now = new Date("2026-05-22T12:00:00Z").getTime();
  vi.setSystemTime(now);
  return now;
}

describe("StatsService — streaks", () => {
  afterEach(() => vi.useRealTimers());

  it("reports zero streak when there are no sessions", () => {
    const service = new StatsService(new FakeStatsRepo({}));
    const stats = service.getProgressStats("s1");
    expect(stats.currentStreak).toBe(0);
    expect(stats.bestStreak).toBe(0);
  });

  it("counts consecutive days ending today", () => {
    const now = freezeToday();
    const service = new StatsService(
      new FakeStatsRepo({ sessionTimes: [now, now - DAY, now - 2 * DAY] })
    );
    const stats = service.getProgressStats("s1");
    expect(stats.currentStreak).toBe(3);
    expect(stats.bestStreak).toBe(3);
  });

  it("breaks the current streak on a gap but keeps the best run", () => {
    const now = freezeToday();
    const service = new StatsService(
      new FakeStatsRepo({ sessionTimes: [now, now - 2 * DAY, now - 3 * DAY] })
    );
    const stats = service.getProgressStats("s1");
    expect(stats.currentStreak).toBe(1); // only today
    expect(stats.bestStreak).toBe(2); // the 2-and-3-days-ago run
  });

  it("keeps the streak alive with a one-day grace period", () => {
    const now = freezeToday();
    const service = new StatsService(
      new FakeStatsRepo({ sessionTimes: [now - DAY, now - 2 * DAY] })
    );
    const stats = service.getProgressStats("s1");
    expect(stats.currentStreak).toBe(2); // studied yesterday — still alive
  });

  it("reports a current streak of zero once the grace period has passed", () => {
    const now = freezeToday();
    const service = new StatsService(
      new FakeStatsRepo({ sessionTimes: [now - 3 * DAY, now - 4 * DAY] })
    );
    const stats = service.getProgressStats("s1");
    expect(stats.currentStreak).toBe(0);
    expect(stats.bestStreak).toBe(2);
  });
});

describe("StatsService — aggregates", () => {
  it("averages session scores", () => {
    const trend: ScoreTrendPoint[] = [
      { sessionId: "a", type: "mcq", score: 60, completedAt: 1 },
      { sessionId: "b", type: "mcq", score: 80, completedAt: 2 },
    ];
    const service = new StatsService(new FakeStatsRepo({ scoreTrend: trend }));
    expect(service.getProgressStats("s1").averageScore).toBe(70);
  });

  it("reports totals and passes through topic accuracy", () => {
    const service = new StatsService(
      new FakeStatsRepo({
        sessionTimes: [1, 2, 3],
        totalQuestions: 42,
        topicAccuracy: [
          { topicName: "BGP", proficiency: 0.5, questionCount: 4 },
        ],
      })
    );
    const stats = service.getProgressStats("s1");
    expect(stats.totalSessions).toBe(3);
    expect(stats.totalQuestionsAnswered).toBe(42);
    expect(stats.topicAccuracy).toHaveLength(1);
  });
});
