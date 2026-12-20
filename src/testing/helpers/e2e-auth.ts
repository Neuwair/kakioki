import { KAKIOKI_CONFIG } from "@/config/kakioki-config";
import {
  deriveCredentialKeys,
  generateKeyPair,
  generateSalt,
  getSodiumClient,
  toBase64Url,
  wrapPrivateKey
} from "@/lib/client/e2e/e2ee-key-derivation";
import { baseURL } from "@/testing/helpers/test-server";
import {
  createTestEmail,
  createTestPassword
} from "@/testing/helpers/e2e-test-data";
import {
  expect,
  type APIRequestContext,
  type Browser,
  type Page,
  type PlaywrightWorkerArgs,
  type Response
} from "@playwright/test";
import { randomUUID } from "node:crypto";

export type TestAccount = {
  email: string;
  username: string;
  password: string;
  authKey: string;
  id: number;
  publicKey: string;
  privateKey: string;
  secretKeyEncrypted: string;
  authSalt: string;
};

export async function createTestAccount(api: APIRequestContext, prefix = "u") {
  await getSodiumClient();
  const emailSuffix = randomUUID().replaceAll("-", "").slice(0, 10);
  const usernameSuffix = randomUUID().replaceAll("-", "").slice(0, 4);
  const credentials = {
    email: createTestEmail(`${prefix}-${emailSuffix}`),
    username: `${prefix}${usernameSuffix}`,
    password: createTestPassword("Test")
  };

  const salt = generateSalt();
  const { authKey, kek } = deriveCredentialKeys(credentials.password, salt);
  const keyPair = await generateKeyPair();
  const secretKeyEncrypted = wrapPrivateKey(keyPair.privateKey, kek);

  const response = await api.post("/api/auth/register", {
    data: {
      email: credentials.email,
      username: credentials.username,
      salt,
      authKey,
      publicKey: keyPair.publicKey,
      secretKeyEncrypted
    }
  });
  if (response.status() !== 201) {
    const errorBody = await response.text();
    console.error(
      `Registration failed: status=${response.status()}, body=${errorBody}`
    );
  }
  expect(response.status()).toBe(201);
  const body = await response.json();
  const account: TestAccount = {
    ...credentials,
    authKey,
    id: body.user.id,
    publicKey: body.user.publicKey,
    privateKey: toBase64Url(keyPair.privateKey),
    secretKeyEncrypted: body.user.secretKeyEncrypted,
    authSalt: body.user.authSalt ?? salt
  };
  return { account, body };
}

export async function createAccountBrowserHarness(
  browser: Browser,
  playwright: PlaywrightWorkerArgs["playwright"]
) {
  const api = await playwright.request.newContext({ baseURL });
  const context = await browser.newContext();
  const { account } = await createTestAccount(api);
  const page = await context.newPage();
  const dispose = async () => {
    await context.close();
    await api.dispose();
  };
  return { page, account, api, context, dispose };
}

export async function submitSignInForm(
  page: Page,
  account: Pick<TestAccount, "email" | "password">,
  rememberDevice = true
): Promise<Response> {
  if (!rememberDevice) {
    await page.getByLabel("Remember this device").uncheck();
  }
  await page.getByLabel("Email").fill(account.email);
  await page.getByRole("textbox", { name: "Password" }).fill(account.password);
  const loginResponsePromise = page.waitForResponse(
    (response) =>
      response.url().endsWith("/api/auth/login") &&
      response.request().method() === "POST"
  );
  await page.getByRole("button", { name: "Sign In" }).click();
  const loginResponse = await loginResponsePromise;
  expect(loginResponse.status()).toBe(200);
  await expect(page).toHaveURL(/\/chat$/, {
    timeout: KAKIOKI_CONFIG.testing.timeouts.assertion.extended
  });
  return loginResponse;
}

export async function signIn(
  page: Page,
  account: Pick<TestAccount, "email" | "password">,
  rememberDevice = true
): Promise<Response> {
  await page.goto("/");
  await page.getByRole("button", { name: "Sign In" }).click();
  return submitSignInForm(page, account, rememberDevice);
}
