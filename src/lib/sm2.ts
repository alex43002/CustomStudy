export interface SM2Result {
  easeFactor: number;
  interval: number; // days
  repetitions: number;
  nextReview: number; // Unix ms
}

/**
 * SM-2 spaced repetition algorithm.
 * quality: 0–2 = failed recall, 3–5 = successful recall
 * Higher quality = easier recall.
 */
export function sm2Update(
  quality: 0 | 1 | 2 | 3 | 4 | 5,
  easeFactor: number,
  interval: number,
  repetitions: number
): SM2Result {
  let newInterval: number;
  let newRepetitions: number;
  let newEaseFactor: number;

  if (quality < 3) {
    newRepetitions = 0;
    newInterval = 1;
  } else {
    newRepetitions = repetitions + 1;
    if (repetitions === 0) {
      newInterval = 1;
    } else if (repetitions === 1) {
      newInterval = 6;
    } else {
      newInterval = Math.round(interval * easeFactor);
    }
  }

  // Update ease factor (minimum 1.3)
  newEaseFactor = Math.max(
    1.3,
    easeFactor + 0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02)
  );

  const nextReview = Date.now() + newInterval * 24 * 60 * 60 * 1000;

  return {
    easeFactor: newEaseFactor,
    interval: newInterval,
    repetitions: newRepetitions,
    nextReview,
  };
}

/** Map self-assessment labels to SM-2 quality scores */
export function ratingToQuality(
  rating: "hard" | "okay" | "easy"
): 0 | 1 | 2 | 3 | 4 | 5 {
  switch (rating) {
    case "hard":
      return 2;
    case "okay":
      return 3;
    case "easy":
      return 5;
  }
}

/** Map a 0–100 score to an SM-2 quality score */
export function scoreToQuality(score: number): 0 | 1 | 2 | 3 | 4 | 5 {
  if (score >= 90) return 5;
  if (score >= 75) return 4;
  if (score >= 60) return 3;
  if (score >= 40) return 2;
  if (score >= 20) return 1;
  return 0;
}
