import type { IStatsRepository } from "@/lib/repositories/interfaces";
import type { ProgressStats } from "@/types";

const MS_PER_DAY = 86_400_000;

/** Computes current and best consecutive-day study streaks from session timestamps. */
function computeStreaks(times: number[]): { current: number; best: number } {
  if (times.length === 0) return { current: 0, best: 0 };

  const days = [...new Set(times.map((t) => Math.floor(t / MS_PER_DAY)))].sort(
    (a, b) => a - b
  );

  let best = 1;
  let run = 1;
  for (let i = 1; i < days.length; i++) {
    if (days[i] === days[i - 1] + 1) {
      run++;
      best = Math.max(best, run);
    } else {
      run = 1;
    }
  }

  const daySet = new Set(days);
  const today = Math.floor(Date.now() / MS_PER_DAY);
  let cursor = daySet.has(today) ? today : today - 1; // 1-day grace period
  let current = 0;
  if (daySet.has(cursor)) {
    current = 1;
    while (daySet.has(cursor - 1)) {
      cursor--;
      current++;
    }
  }

  return { current, best };
}

export class StatsService {
  constructor(private readonly stats: IStatsRepository) {}

  getProgressStats(studySetId: string): ProgressStats {
    const scoreTrend = this.stats.getScoreTrend(studySetId);
    const topicAccuracy = this.stats.getTopicAccuracy(studySetId);
    const sessionTimes = this.stats.getCompletedSessionTimes(studySetId);
    const { current, best } = computeStreaks(sessionTimes);

    const averageScore =
      scoreTrend.length > 0
        ? Math.round(
            scoreTrend.reduce((sum, p) => sum + p.score, 0) / scoreTrend.length
          )
        : 0;

    return {
      scoreTrend,
      topicAccuracy,
      currentStreak: current,
      bestStreak: best,
      totalSessions: sessionTimes.length,
      totalQuestionsAnswered: this.stats.getTotalQuestionsAnswered(studySetId),
      averageScore,
    };
  }
}
