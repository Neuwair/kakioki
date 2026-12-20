import { KAKIOKI_CONFIG } from "@/config/kakioki-config";
import { submitSignInForm } from "@/testing/helpers/e2e-auth";
import {
  createTestEmail,
  createTestPassword
} from "@/testing/helpers/e2e-test-data";
import { baseURL } from "@/testing/helpers/test-server";
import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";

test("sign up prompts for avatar, skip logs out, then sign in reaches chat", async ({
  page
}) => {
  test.setTimeout(KAKIOKI_CONFIG.testing.timeouts.test.extended);
  const email = createTestEmail(`avatar-${randomUUID()}`);
  const username = `avatar${randomUUID().replaceAll("-", "").slice(0, 4)}`;
  const password = createTestPassword("Avatar");

  await page.goto("/");

  await page.getByRole("button", { name: "Create Account" }).click();

  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Username").fill(username);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByLabel("Confirm Password", { exact: true }).fill(password);

  await page
    .getByRole("form", { name: "Create account" })
    .getByRole("button", { name: "Create account", exact: true })
    .click();

  await expect(page.getByRole("heading", { name: "KAKiOKi" })).toBeVisible();
  await expect(
    page.getByText("Would you like to upload an avatar?")
  ).toBeVisible();

  const skipResponsePromise = page.waitForResponse(
    (response) =>
      response.url().endsWith("/api/auth/logout") &&
      response.request().method() === "POST"
  );
  await page.getByRole("button", { name: "Skip" }).click();
  await skipResponsePromise;

  await expect(page).toHaveURL(`${baseURL}/`);

  const meResponse = await page.request.post("/api/auth/me", { data: {} });
  expect(meResponse.status()).toBe(200);
  expect((await meResponse.json()).user).toBeNull();

  await submitSignInForm(page, { email, password });
});
