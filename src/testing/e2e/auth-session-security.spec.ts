import { KAKIOKI_CONFIG } from "@/config/kakioki-config";
import { KAKIOKI_TEST_CONFIG } from "@/config/kakioki-test-config";
import { logout, postMe } from "@/testing/helpers/auth-security-actions";
import {
  expectBrowserCredentialAudit,
  expectNoSession
} from "@/testing/helpers/auth-security-assertions";
import {
  createAccountBrowserHarness,
  createTestAccount,
  signIn
} from "@/testing/helpers/e2e-auth";
import { baseURL } from "@/testing/helpers/test-server";
import { expect, test } from "@playwright/test";

const TEST_TIMEOUTS = KAKIOKI_CONFIG.testing.timeouts;

test.describe.configure({ timeout: TEST_TIMEOUTS.test.extended });

test("registration issues an HttpOnly session and logout revokes it", async ({
  playwright
}) => {
  const api = await playwright.request.newContext({ baseURL });
  const secondUserApi = await playwright.request.newContext({ baseURL });
  const anonymous = await playwright.request.newContext({ baseURL });

  try {
    const { account, body } = await createTestAccount(api);
    const { account: secondAccount } = await createTestAccount(secondUserApi);
    expect(body.token).toBeUndefined();
    expect(body.user).toMatchObject({ email: account.email });
    expect((await postMe(api)).status()).toBe(200);
    const secondUserBefore = await postMe(secondUserApi);
    expect(secondUserBefore.status()).toBe(200);
    expect((await secondUserBefore.json()).user.username).toBe(
      secondAccount.username
    );

    const sessionCookie = (await api.storageState()).cookies.find(
      (cookie) => cookie.name === KAKIOKI_CONFIG.auth.cookieName
    );
    expect(sessionCookie).toBeDefined();
    expect(sessionCookie?.httpOnly).toBe(true);

    const profileResponse = await anonymous.put(
      KAKIOKI_TEST_CONFIG.AUTH_SECURITY_ROUTES.profile,
      {
        data: { userId: body.user.id, username: "unauthorized" }
      }
    );
    expect(profileResponse.status()).toBe(401);
    const crossUserProfileResponse = await secondUserApi.put(
      KAKIOKI_TEST_CONFIG.AUTH_SECURITY_ROUTES.profile,
      {
        data: { userId: body.user.id, username: "hacker" }
      }
    );
    expect(crossUserProfileResponse.status()).toBe(200);

    const victimMe = await postMe(api);
    expect((await victimMe.json()).user.username).toBe(account.username);
    const secondUserMe = await postMe(secondUserApi);
    expect((await secondUserMe.json()).user.username).toBe("hacker");

    const logoutResponse = await logout(api);
    expect(logoutResponse.status()).toBe(200);
    await expectNoSession(await postMe(api));

    const replayResponse = await anonymous.post(
      KAKIOKI_TEST_CONFIG.AUTH_SECURITY_ROUTES.me,
      {
        data: {},
        headers: {
          Authorization: `Bearer ${sessionCookie?.value}`
        }
      }
    );
    expect(replayResponse.status()).toBe(200);
    expect((await replayResponse.json()).user).toBeNull();

    const protectedReplayResponse = await anonymous.put(
      KAKIOKI_TEST_CONFIG.AUTH_SECURITY_ROUTES.profile,
      {
        data: { userId: body.user.id, username: "hacker" },
        headers: {
          Authorization: `Bearer ${sessionCookie?.value}`
        }
      }
    );
    expect(protectedReplayResponse.status()).toBe(401);
  } finally {
    await api.dispose();
    await secondUserApi.dispose();
    await anonymous.dispose();
  }
});

test("browser credentials stay out of JavaScript-readable storage, URLs, and logs", async ({
  browser,
  playwright
}) => {
  const { page, account, dispose } = await createAccountBrowserHarness(
    browser,
    playwright
  );

  try {
    const urls: string[] = [];
    const consoleMessages: string[] = [];
    page.on("request", (browserRequest) => urls.push(browserRequest.url()));
    page.on("console", (message) => consoleMessages.push(message.text()));

    const loginResponse = await signIn(page, account);
    const loginBody = await loginResponse.json();
    expect(loginBody.token).toBeUndefined();
    expect(loginBody.sessionId).toBeUndefined();

    await expectBrowserCredentialAudit(page, account, urls, consoleMessages);

    await page.getByRole("button", { name: "Log out" }).click();
    await expect(page).toHaveURL(`${baseURL}/`);
  } finally {
    await dispose();
  }
});

test("login request body carries an authKey, never a raw password", async ({
  browser,
  playwright
}) => {
  const { page, account, dispose } = await createAccountBrowserHarness(
    browser,
    playwright
  );
  try {
    const loginBodies: Record<string, unknown>[] = [];
    page.on("request", (request) => {
      if (
        request
          .url()
          .endsWith(KAKIOKI_TEST_CONFIG.AUTH_SECURITY_ROUTES.login) &&
        request.method() === "POST"
      ) {
        const postData = request.postData();
        if (postData) {
          loginBodies.push(JSON.parse(postData) as Record<string, unknown>);
        }
      }
    });

    await signIn(page, account);
    expect(loginBodies.length).toBe(1);
    const body = loginBodies[0];
    expect(typeof body.authKey).toBe("string");
    expect(body.password).toBeUndefined();
    expect(JSON.stringify(body)).not.toContain(account.password);
  } finally {
    await dispose();
  }
});
