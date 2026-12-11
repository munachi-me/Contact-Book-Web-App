import { config } from "dotenv";
import { expect, test } from "@playwright/test";

config({ path: ".env.local", quiet: true });

test("a new member receives Free and can open plan and usage", async ({ page }) => {
  const email = `e2e-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.test`;
  await page.goto("/register");
  await page.getByLabel("Full name").fill("Plan Test Member");
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill("correct-horse-battery-staple");
  await page.getByRole("button", { name: /create free account/i }).click();
  await expect(page).toHaveURL(/\/dashboard$/, { timeout: 15_000 });

  await page.goto("/settings/plan");
  await expect(page.getByRole("heading", { name: "Your plan, in plain sight." })).toBeVisible();
  await expect(page.getByText("Free", { exact: true }).first()).toBeVisible();
  await expect(page.getByText(/contacts/i).first()).toBeVisible();
  await expect(page.getByText(/100/).first()).toBeVisible();
  await expect(page.getByText(/Plus and Pro are coming soon/i)).toBeVisible();
});

test("an administrator can inspect plans and platform settings", async ({ page }) => {
  const username = process.env.ADMIN_USERNAME;
  const password = process.env.ADMIN_PASSWORD;
  test.skip(!username || !password, "Administrator credentials are not configured for this environment.");

  await page.goto("/admin/login");
  await page.getByLabel("Username").fill(username!);
  await page.getByLabel("Password", { exact: true }).fill(password!);
  await page.getByRole("button", { name: /sign in/i }).click();
  await expect(page).toHaveURL(/\/admin$/, { timeout: 15_000 });

  await page.goto("/admin/plans");
  await expect(page.getByRole("heading", { name: "Plans & entitlements" })).toBeVisible();
  await expect(page.getByText("No billing provider is connected")).toBeVisible();
  await expect(page.getByText("Free", { exact: true }).first()).toBeVisible();

  await page.goto("/admin/settings");
  await expect(page.getByRole("heading", { name: "Admin settings" })).toBeVisible();
  await expect(page.getByText("Platform configuration")).toBeVisible();
  await expect(page.getByLabel("Default plan for new members")).toBeVisible();
});
