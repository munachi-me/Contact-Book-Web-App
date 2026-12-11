import { expect, test } from "@playwright/test";

test.use({ viewport: { width: 390, height: 844 } });

for (const path of ["/", "/pricing", "/login", "/register", "/admin/login"]) {
  test(`${path} fits a mobile viewport without horizontal overflow`, async ({ page }) => {
    await page.goto(path);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });
}

test("pricing tiers remain readable on mobile", async ({ page }) => {
  await page.goto("/pricing");
  await expect(page.getByRole("heading", { name: "Free" }).first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "Plus" }).first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "Pro" }).first()).toBeVisible();
});
