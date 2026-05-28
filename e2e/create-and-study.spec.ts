import { test, expect } from "@playwright/test";
import { SAMPLE_GENERATION } from "./fixtures";

test.describe("Create and study flow", () => {
  test("generates a set from input, saves it, and runs a flashcard session", async ({
    page,
  }) => {
    // Mock the AI generation endpoint — the route now returns plain JSON.
    await page.route("**/api/generate", async (route) => {
      await route.fulfill({ status: 200, json: SAMPLE_GENERATION });
    });

    // 1. Fill in the create wizard.
    await page.goto("/study-sets/new");
    await page.locator("#set-name").fill("E2E Networking Set");
    await page
      .getByPlaceholder(/paste study notes/i)
      .fill(
        "Networking fundamentals covering routing protocols, IP addressing, " +
          "subnetting, and the OSI model in enough depth to generate questions."
      );

    // 2. Generate → preview.
    await page.getByRole("button", { name: /generate study content/i }).click();
    await expect(
      page.getByRole("button", { name: /save study set/i })
    ).toBeVisible({ timeout: 30_000 });

    // 3. Save → land on the detail page.
    await page.getByRole("button", { name: /save study set/i }).click();
    await expect(page).toHaveURL(/\/study-sets\/[A-Za-z0-9_-]+$/);
    await expect(
      page.getByRole("heading", { name: /choose study mode/i })
    ).toBeVisible();

    // 4. Pick Flashcards and start a session.
    await page.getByRole("button", { name: /flashcards/i }).click();
    await page.getByRole("button", { name: /start session/i }).click();
    await expect(page).toHaveURL(/\/study-sets\/.+\/study\?mode=flashcard/);

    // Wait for the first card to render before driving the keyboard.
    await expect(page.getByText(/press space to flip/i)).toBeVisible({
      timeout: 15_000,
    });

    // 5. Flip and rate each card until the score screen appears.
    for (let i = 0; i < 20; i++) {
      if (
        await page
          .getByText(/session complete/i)
          .isVisible()
          .catch(() => false)
      ) {
        break;
      }
      await page.keyboard.press("Space"); // flip the card
      const easy = page.getByRole("button", { name: /^easy/i });
      await easy.waitFor({ state: "visible", timeout: 5_000 });
      await easy.click();
    }

    // 6. Score screen reached.
    await expect(page.getByText(/session complete/i)).toBeVisible();
  });
});
