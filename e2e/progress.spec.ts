import { test, expect } from "@playwright/test";
import { seedStudySet } from "./fixtures";

interface ApiQuestion {
  id: string;
}

test.describe("Progress history", () => {
  test("shows charts and totals after a completed session", async ({
    page,
    request,
  }) => {
    const setId = await seedStudySet(request, "Progress E2E Set");

    // Complete one MCQ session via the API so there is progress data.
    const qRes = await request.get(
      `/api/questions/${setId}?mode=mcq&limit=5`
    );
    const questions = (await qRes.json()) as ApiQuestion[];

    const sRes = await request.post("/api/sessions", {
      data: {
        action: "create",
        studySetId: setId,
        type: "mcq",
        questionCount: questions.length,
      },
    });
    const session = (await sRes.json()) as { id: string };

    await request.post("/api/sessions", {
      data: {
        action: "complete",
        sessionId: session.id,
        answers: questions.map((q, i) => ({
          questionId: q.id,
          userAnswer: "x",
          isCorrect: i % 2 === 0,
          score: i % 2 === 0 ? 100 : 0,
          feedback: null,
          timeSpent: 1000,
        })),
      },
    });

    await page.goto(`/study-sets/${setId}/progress`);
    await expect(
      page.getByRole("heading", { name: /^progress$/i })
    ).toBeVisible();

    // Charts rendered with the completed session reflected.
    await expect(page.getByText(/score over time/i)).toBeVisible();
    await expect(page.getByText(/1 completed session/i)).toBeVisible();
    await expect(page.getByText(/proficiency by topic/i)).toBeVisible();
  });
});
