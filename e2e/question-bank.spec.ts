import { test, expect } from "@playwright/test";
import { seedStudySet } from "./fixtures";

test.describe("Question bank browser", () => {
  test("lists, searches, and hides questions", async ({ page, request }) => {
    const setId = await seedStudySet(request, "Question Bank E2E Set");

    await page.goto(`/study-sets/${setId}/questions`);
    await expect(
      page.getByRole("heading", { name: /question bank/i })
    ).toBeVisible();

    // All 26 seeded questions are present.
    await expect(page.getByText(/showing 26 of 26/i)).toBeVisible();
    await expect(page.getByText("Flashcard prompt 5?")).toBeVisible();

    // Search narrows the list.
    await page
      .getByPlaceholder(/search questions and answers/i)
      .fill("Flashcard prompt 5?");
    await expect(page.getByText(/showing 1 of 26/i)).toBeVisible();
    await expect(page.getByText("Flashcard prompt 5?")).toBeVisible();
    await expect(page.getByText("Flashcard prompt 9?")).toHaveCount(0);

    // Clear the search, then hide the first question.
    await page.getByPlaceholder(/search questions and answers/i).fill("");
    await page.getByLabel("Hide").first().click();
    await expect(page.getByText(/hidden from sessions/i)).toBeVisible();
  });

  test("opens the edit dialog for a question", async ({ page, request }) => {
    const setId = await seedStudySet(request, "Edit Dialog E2E Set");

    await page.goto(`/study-sets/${setId}/questions`);
    await page.getByLabel("Edit").first().click();
    await expect(
      page.getByRole("heading", { name: /edit question/i })
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: /save changes/i })
    ).toBeVisible();
  });
});
