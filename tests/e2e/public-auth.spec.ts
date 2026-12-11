import { expect, test } from "@playwright/test";

test("public landing page links to member registration and sign in", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /your people/i }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: /get started free/i }).first()).toHaveAttribute("href", "/register");
  await expect(page.getByRole("link", { name: "Sign in", exact: true }).first()).toHaveAttribute("href", "/login");
});

test("member sign-in and registration expose accessible credential fields", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByRole("heading", { name: "Sign in to Contact Book" })).toBeVisible();
  await expect(page.getByLabel("Email address")).toHaveAttribute("type", "email");
  await expect(page.getByLabel("Password", { exact: true })).toHaveAttribute("type", "password");

  await page.goto("/register");
  await expect(page.getByRole("heading", { name: "Start with your people" })).toBeVisible();
  await expect(page.getByLabel("Full name")).toBeVisible();
  await expect(page.getByLabel("Password", { exact: true })).toHaveAttribute("minlength", "12");
  await expect(page.getByText(/no email verification and no payment details/i)).toBeVisible();
});

test("administrator sign-in remains a separate page and states configuration requirements", async ({ page }) => {
  await page.goto("/admin/login");
  await expect(page.getByRole("heading", { name: "Administrator sign in" })).toBeVisible();
  await expect(page.getByText(/stored separately from member sessions/i).first()).toBeVisible();
});
