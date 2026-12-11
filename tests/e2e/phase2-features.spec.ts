import { config } from "dotenv";
import { expect, test } from "@playwright/test";

config({ path: ".env.local", quiet: true });

test("member can use custom fields, reminders, timeline, duplicate merge, undo, and backup", async ({ page }) => {
  test.setTimeout(60_000);
  const email = `phase2-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.test`;
  await page.goto("/register");
  await page.getByLabel("Full name").fill("Phase Two Member");
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill("correct-horse-battery-staple");
  await page.getByRole("button", { name: /create free account/i }).click();
  await expect(page).toHaveURL(/\/dashboard$/, { timeout: 15_000 });

  const fieldResponse = await page.request.post("/api/custom-fields", { data: { key: "tier", label: "Tier", fieldType: "dropdown", options: ["Gold", "Silver"] } });
  expect(fieldResponse.status()).toBe(201);
  const field = (await fieldResponse.json()).field;

  const contactPayload = {
    firstName: "Ada", lastName: "Lovelace", displayName: "Ada Lovelace", jobTitle: "Analyst", website: null, birthday: "12-10", birthdayHasYear: false,
    companyId: null, isFavorite: true, phones: [{ value: "+1 202 555 0100", label: "mobile" }], emails: [{ value: "ada@example.test", label: "work" }],
    addresses: [], socialLinks: [], labels: ["Client"], customFields: { [field.id]: "Gold" }, allowDuplicates: true,
  };
  const first = await page.request.post("/api/contacts", { data: contactPayload });
  expect(first.status()).toBe(201);
  const contact = (await first.json()).contact;
  const second = await page.request.post("/api/contacts", { data: { ...contactPayload, displayName: "Ada Lovelace", jobTitle: "Mathematician", allowDuplicates: true } });
  expect(second.status()).toBe(201);
  const duplicateContact = (await second.json()).contact;

  const expiredInvite = await page.request.post("/api/sharing/invitations", { data: { email: "friend@example.test", resourceType: "contact", resourceId: contact.id, permission: "viewer", expiresAt: new Date(Date.now() - 60_000).toISOString() } });
  expect(expiredInvite.status()).toBe(422);

  const timeline = await page.request.post(`/api/contacts/${contact.id}/timeline`, { data: { kind: "call", title: "Discovery call", content: "Discussed the proposal.", occurredAt: new Date().toISOString(), visibility: "shared" } });
  expect(timeline.status()).toBe(201);

  const reminder = await page.request.post("/api/reminders", { data: { contactId: contact.id, title: "Send proposal", description: "Follow up by email", dueAt: new Date(Date.now() + 86_400_000).toISOString() } });
  expect(reminder.status()).toBe(201);
  const reminderList = await page.request.get("/api/reminders");
  expect(reminderList.ok()).toBeTruthy();
  expect((await reminderList.json()).reminders.length).toBeGreaterThan(0);

  const duplicates = await page.request.get("/api/contacts/duplicates");
  expect(duplicates.ok()).toBeTruthy();
  const suggestions = (await duplicates.json()).suggestions as { contactA: { id: string }; contactB: { id: string }; score: number }[];
  expect(suggestions.some((suggestion) => [suggestion.contactA.id, suggestion.contactB.id].includes(contact.id) && [suggestion.contactA.id, suggestion.contactB.id].includes(duplicateContact.id))).toBeTruthy();

  const merge = await page.request.post("/api/contacts/merge", { data: { primaryId: contact.id, secondaryId: duplicateContact.id } });
  expect(merge.status()).toBe(201);
  const mergeId = (await merge.json()).merge.id;

  const undo = await page.request.post(`/api/contacts/merge/${mergeId}/undo`);
  expect(undo.ok()).toBeTruthy();

  const ignore = await page.request.post("/api/contacts/duplicates/ignore", { data: { contactAId: contact.id, contactBId: duplicateContact.id } });
  expect(ignore.ok()).toBeTruthy();
  const afterIgnore = await page.request.get("/api/contacts/duplicates");
  const remaining = (await afterIgnore.json()).suggestions as { contactA: { id: string }; contactB: { id: string } }[];
  expect(remaining.some((suggestion) => [suggestion.contactA.id, suggestion.contactB.id].includes(contact.id) && [suggestion.contactA.id, suggestion.contactB.id].includes(duplicateContact.id))).toBeFalsy();

  const backup = await page.request.get("/api/backup");
  expect(backup.ok()).toBeTruthy();
  const document = await backup.json();
  expect(document.version).toBe(1);
  expect(document.contacts.length).toBeGreaterThanOrEqual(2);

  const preview = await page.request.post("/api/backup", { data: { backup: document, dryRun: true } });
  expect(preview.ok()).toBeTruthy();
  expect((await preview.json()).preview.skipped).toBeGreaterThanOrEqual(2);

  await page.goto("/contacts/duplicates");
  await expect(page.getByRole("heading", { name: "Duplicate review" })).toBeVisible();
  await page.goto("/settings/custom-fields");
  await expect(page.getByText("Tier", { exact: true })).toBeVisible();

  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of ["/contacts", "/contacts/duplicates", "/settings/custom-fields", "/import-export"]) {
    await page.goto(path);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, `${path} should not overflow horizontally`).toBeLessThanOrEqual(1);
  }
});
