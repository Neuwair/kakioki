import { KAKIOKI_CONFIG } from "@/config/kakioki-config";
import {
  createTestEmail,
  createTestPassword
} from "@/testing/helpers/e2e-test-data";
import { baseURL } from "@/testing/helpers/test-server";
import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";

const FORBIDDEN_MESSAGES = [
  "mismatched clientId",
  "Channel denied access",
  "Realtime operation failed",
  "User presence update error",
  "Presence leave error"
];

function hasForbidden(message: string): boolean {
  const lower = message.toLowerCase();
  return FORBIDDEN_MESSAGES.some((forbidden) =>
    lower.includes(forbidden.toLowerCase())
  );
}

test("realtime client follows identity changes across signup, logout, and login without Ably identity errors", async ({
  page
}) => {
  test.setTimeout(KAKIOKI_CONFIG.testing.timeouts.test.extended);

  const collected: string[] = [];
  page.on("console", (message) => collected.push(message.text()));
  page.on("pageerror", (error) => collected.push(error.message));

  const presenceResponses: number[] = [];
  page.on("response", (response) => {
    if (response.url().endsWith("/api/auth/presence")) {
      presenceResponses.push(response.status());
    }
  });

  const assertNoForbidden = () => {
    const violations = collected.filter((message) => hasForbidden(message));
    expect(violations).toEqual([]);
  };

  const signup = async (email: string, username: string, password: string) => {
    await page.getByRole("button", { name: "Create account" }).click();
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Username").fill(username);
    await page.getByLabel("Password", { exact: true }).fill(password);
    await page.getByLabel("Confirm Password", { exact: true }).fill(password);
    await page
      .getByRole("form", { name: "Create account" })
      .getByRole("button", { name: "Create account", exact: true })
      .click();
    await expect(
      page.getByText("Would you like to upload an avatar?")
    ).toBeVisible();
  };

  const skipAvatar = async () => {
    let lastError: Error | undefined;
    for (let attempt = 0; attempt < 2; attempt++) {
      const logoutResponse = page.waitForResponse(
        (response) =>
          response.url().endsWith("/api/auth/logout") &&
          response.request().method() === "POST"
      );
      try {
        await page.getByRole("button", { name: "Skip" }).click();
        await logoutResponse;
        break;
      } catch (error) {
        lastError = error as Error;
      }
    }
    if (lastError) throw lastError;
    await expect(page).toHaveURL(baseURL + "/");
    await expect(page.getByRole("textbox", { name: "@Email" })).toBeVisible();
  };

  const signIn = async (email: string, password: string) => {
    const emailInput = page.getByRole("textbox", { name: "@Email" });
    const passwordInput = page.getByRole("textbox", { name: "Password" });
    if (!(await emailInput.isVisible()) || !(await passwordInput.isVisible())) {
      await page.getByRole("button", { name: "Sign in" }).click();
      await emailInput.waitFor({ state: "visible" });
      await passwordInput.waitFor({ state: "visible" });
    }
    await emailInput.fill(email);
    await passwordInput.fill(password);
    await page
      .getByRole("form", { name: "Sign in" })
      .getByRole("button", { name: "Sign in", exact: true })
      .click();
    await expect(page).toHaveURL(/\/chat$/, {
      timeout: KAKIOKI_CONFIG.testing.timeouts.assertion.extended
    });
  };

  const emailA = createTestEmail(`lifecycle-a-${randomUUID().slice(0, 6)}`);
  const usernameA = `lifea${randomUUID().slice(0, 4)}`;
  const passwordA = createTestPassword("LifecycleA");
  const emailB = createTestEmail(`lifecycle-b-${randomUUID().slice(0, 6)}`);
  const usernameB = `lifeb${randomUUID().slice(0, 4)}`;
  const passwordB = createTestPassword("LifecycleB");

  await page.goto("/");

  await signup(emailA, usernameA, passwordA);
  await skipAvatar();

  await signup(emailB, usernameB, passwordB);
  await page.waitForTimeout(3_000);
  assertNoForbidden();
  expect(presenceResponses.filter((status) => status === 401)).toEqual([]);

  await skipAvatar();

  await signIn(emailB, passwordB);
  await expect(page).toHaveURL(/\/chat$/);

  const securityResponse = await page.request.post("/api/security");
  expect(securityResponse.status()).toBe(200);
});
