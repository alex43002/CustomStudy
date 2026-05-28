import { describe, it, expect, vi, afterEach } from "vitest";
import { sm2Update, ratingToQuality, scoreToQuality } from "./sm2";

describe("sm2Update", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  describe("failed recall (quality < 3)", () => {
    it("resets repetitions to 0 and interval to 1", () => {
      const result = sm2Update(1, 2.5, 30, 5);
      expect(result.repetitions).toBe(0);
      expect(result.interval).toBe(1);
    });

    it("resets even when prior progress was substantial", () => {
      const result = sm2Update(0, 2.8, 120, 10);
      expect(result.repetitions).toBe(0);
      expect(result.interval).toBe(1);
    });
  });

  describe("successful recall (quality >= 3)", () => {
    it("first review yields interval 1, repetitions 1", () => {
      const result = sm2Update(4, 2.5, 0, 0);
      expect(result.interval).toBe(1);
      expect(result.repetitions).toBe(1);
    });

    it("second review yields interval 6", () => {
      const result = sm2Update(4, 2.5, 1, 1);
      expect(result.interval).toBe(6);
      expect(result.repetitions).toBe(2);
    });

    it("third+ review multiplies interval by ease factor", () => {
      const result = sm2Update(4, 2.5, 6, 2);
      expect(result.interval).toBe(Math.round(6 * 2.5)); // 15
      expect(result.repetitions).toBe(3);
    });
  });

  describe("ease factor", () => {
    it("increases on a perfect recall (quality 5)", () => {
      const result = sm2Update(5, 2.5, 6, 2);
      expect(result.easeFactor).toBeCloseTo(2.6, 5);
    });

    it("stays the same on quality 4", () => {
      const result = sm2Update(4, 2.5, 6, 2);
      expect(result.easeFactor).toBeCloseTo(2.5, 5);
    });

    it("decreases on a hard recall (quality 3)", () => {
      const result = sm2Update(3, 2.5, 6, 2);
      expect(result.easeFactor).toBeCloseTo(2.36, 5);
    });

    it("never drops below the 1.3 floor", () => {
      const result = sm2Update(0, 1.3, 6, 2);
      expect(result.easeFactor).toBe(1.3);
    });
  });

  describe("nextReview", () => {
    it("schedules interval days into the future", () => {
      vi.useFakeTimers();
      const now = new Date("2026-05-22T12:00:00Z");
      vi.setSystemTime(now);

      const result = sm2Update(4, 2.5, 1, 1); // interval becomes 6
      const expected = now.getTime() + 6 * 24 * 60 * 60 * 1000;
      expect(result.nextReview).toBe(expected);
    });
  });
});

describe("ratingToQuality", () => {
  it("maps hard to 2", () => expect(ratingToQuality("hard")).toBe(2));
  it("maps okay to 3", () => expect(ratingToQuality("okay")).toBe(3));
  it("maps easy to 5", () => expect(ratingToQuality("easy")).toBe(5));
});

describe("scoreToQuality", () => {
  it.each([
    [100, 5],
    [90, 5],
    [89, 4],
    [75, 4],
    [74, 3],
    [60, 3],
    [59, 2],
    [40, 2],
    [39, 1],
    [20, 1],
    [19, 0],
    [0, 0],
  ])("maps score %i to quality %i", (score, quality) => {
    expect(scoreToQuality(score)).toBe(quality);
  });
});
