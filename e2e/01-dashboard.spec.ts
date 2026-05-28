import { test, expect } from "@playwright/test";

interface ApiSet {
  id: string;
}

// Numbered to run first. Clears all study sets so the empty-state assertions
// hold regardless of the shared E2E database's prior contents.
test.describe("Dashboard", () => {
  test.beforeEach(async ({ request }) => {
    const sets = (await (await request.get("/api/study-sets")).json()) as ApiSet[];
    for (const set of sets) {
      await request.delete(`/api/study-sets/${set.id}`);
    }
  });

  test("shows the empty state with a create call-to-action", async ({ page }) => {
    await page.goto("/");
    await expect(
      page.getByRole("heading", { name: "Study Library", exact: true })
    ).toBeVisible();
    await expect(page.getByText(/your study library is empty/i)).toBeVisible();
    await expect(
      page.getByRole("link", { name: /create study set/i })
    ).toBeVisible();
  });

  test("the create CTA navigates to the new study set page", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: /create study set/i }).click();
    await expect(page).toHaveURL(/\/study-sets\/new/);
    await expect(
      page.getByRole("heading", { name: /new study set/i })
    ).toBeVisible();
  });
});
