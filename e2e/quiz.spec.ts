import { test, expect } from "@playwright/test";
import { seedStudySet } from "./fixtures";

test.describe("Multiple choice quiz", () => {
  test("runs an MCQ session through to the score screen", async ({
    page,
    request,
  }) => {
    const setId = await seedStudySet(request, "Quiz E2E Set");

    await page.goto(`/study-sets/${setId}`);
    await expect(
      page.getByRole("heading", { name: /choose study mode/i })
    ).toBeVisible();

    await page.getByRole("button", { name: /multiple choice/i }).click();
    await page.getByRole("button", { name: /start session/i }).click();
    await expect(page).toHaveURL(/\/study\?mode=mcq/);

    // Wait for the first question to render before driving the keyboard.
    await expect(page.getByText(/question 1 of/i)).toBeVisible({
      timeout: 15_000,
    });

    // Answer each question (key "1" picks the first option) and advance.
    for (let i = 0; i < 30; i++) {
      if (
        await page
          .getByText(/session complete/i)
          .isVisible()
          .catch(() => false)
      ) {
        break;
      }
      await page.keyboard.press("1");
      const advance = page.getByRole("button", {
        name: /next question|see results/i,
      });
      await advance.waitFor({ state: "visible", timeout: 5_000 });
      await advance.click();
    }

    await expect(page.getByText(/session complete/i)).toBeVisible();
    await expect(page.getByText(/multiple choice/i)).toBeVisible();
  });
});
