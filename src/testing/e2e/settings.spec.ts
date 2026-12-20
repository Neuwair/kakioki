import { KAKIOKI_CONFIG } from "@/config/kakioki-config";
import { createTestAccount, signIn } from "@/testing/helpers/e2e-auth";
import { createTestEmail } from "@/testing/helpers/e2e-test-data";
import {
  expect,
  test,
  type APIRequestContext,
  type Page
} from "@playwright/test";
import { randomUUID } from "node:crypto";

test.describe.configure({
  timeout: KAKIOKI_CONFIG.testing.timeouts.test.extended
});

async function ensureUnlocked(page: Page, password: string) {
  const unlockInput = page.locator("#e2ee-unlock-password");
  if (await unlockInput.isVisible().catch(() => false)) {
    await unlockInput.fill(password);
    await page.getByRole("button", { name: "Unlock" }).click();
    await expect(unlockInput).toBeHidden();
  }
}

async function openSettings(page: Page, request: APIRequestContext) {
  const { account } = await createTestAccount(request);
  await signIn(page, account);
  await page.goto("/settings");
  await ensureUnlocked(page, account.password);
  return account;
}

test("settings page: edit bio, switch status, change email", async ({
  page,
  request
}) => {
  const suffix = randomUUID().replaceAll("-", "").slice(0, 10);
  await openSettings(page, request);

  const bio = `Bio ${suffix}`;
  await page.getByRole("button", { name: "Edit biography" }).click();
  await page.getByPlaceholder("Enter your biography").fill(bio);
  await page.getByPlaceholder("Enter your biography").press("Enter");
  await expect(page.getByRole("button", { name: "Edit biography" })).toHaveText(
    bio
  );

  await page.getByRole("button", { name: "Away" }).click();
  await expect(page.getByTestId("current-status")).toHaveClass(
    /text-amber-200/
  );

  const nextEmail = createTestEmail(`set-${suffix}-new`);
  await page.locator("#currentEmail").click();
  await page.locator("#currentEmail").fill(nextEmail);
  await page
    .locator('form[aria-label="Change email"]')
    .getByRole("button", { name: "Save" })
    .click();
  await expect(
    page.getByText("Your @email address has been successfully changed!")
  ).toBeVisible();
});

test("settings page: avatar modal opens from the profile card", async ({
  page,
  request
}) => {
  await openSettings(page, request);

  await page.getByRole("button", { name: "Change avatar" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Choose an avatar image" })
  ).toBeVisible();
});
