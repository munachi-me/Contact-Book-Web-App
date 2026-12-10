import { expect, test } from "@playwright/test";

test("public landing page links to member registration and sign in", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /people first/i })).toBeVisible();
  await expect(page.getByRole("link", { name: /create account/i }).first()).toHaveAttribute("href", "/register");
  await expect(page.getByRole("link", { name: "Sign in", exact: true }).first()).toHaveAttribute("href", "/login");
});

test("member sign-in and registration expose accessible credential fields", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByRole("heading", { name: /sign in to your account/i })).toBeVisible();
  await expect(page.getByLabel("Email address")).toHaveAttribute("type", "email");
  await expect(page.getByLabel("Password")).toHaveAttribute("minlength", "12");

  await page.goto("/register");
  await expect(page.getByRole("heading", { name: /start with your people/i })).toBeVisible();
  await expect(page.getByLabel("Full name")).toBeVisible();
  await expect(page.getByText(/no email verification needed/i)).toBeVisible();
});

test("administrator sign-in remains a separate page and states configuration requirements", async ({ page }) => {
  await page.goto("/admin/login");
  await expect(page.getByRole("heading", { name: "Administrator sign in" })).toBeVisible();
  await expect(page.getByText(/separate from member accounts and sessions/i)).toBeVisible();
});
