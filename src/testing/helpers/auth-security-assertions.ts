import { KAKIOKI_CONFIG } from "@/config/kakioki-config";
import { AUTH_SECURITY_TEST_VALUES } from "@/testing/helpers/auth-security-constants";
import type { TestAccount } from "@/testing/helpers/e2e-auth";
import { expect, type APIResponse, type Page } from "@playwright/test";

export async function expectNoSession(response: APIResponse) {
  expect(response.status()).toBe(200);
  expect((await response.json()).user).toBeNull();
}

export async function expectBrowserCredentialAudit(
  page: Page,
  account: TestAccount,
  urls: string[],
  consoleMessages: string[]
) {
  const forbiddenPattern = AUTH_SECURITY_TEST_VALUES.forbiddenStorageKeyPattern;
  const browserAudit = await page.evaluate(
    ({ cookieName, patternSource, patternFlags }) => {
      const forbiddenPattern = new RegExp(patternSource, patternFlags);
      const forbiddenStorageKeys: string[] = [];
      const credentialValuesInStorage: string[] = [];

      for (const storage of [sessionStorage, localStorage]) {
        for (const key of Object.keys(storage)) {
          if (forbiddenPattern.test(key)) {
            forbiddenStorageKeys.push(key);
          }
          if (storage.getItem(key)?.includes("secretKeyEncrypted")) {
            credentialValuesInStorage.push(key);
          }
        }
      }

      forbiddenPattern.lastIndex = 0;
      const authCookieReadable = document.cookie
        .split(";")
        .some((cookie) => cookie.trim().startsWith(`${cookieName}=`));

      return {
        forbiddenStorageKeys,
        authCookieReadable,
        credentialValuesInStorage
      };
    },
    {
      cookieName: KAKIOKI_CONFIG.auth.cookieName,
      patternSource: forbiddenPattern.source,
      patternFlags: forbiddenPattern.flags
    }
  );

  expect(browserAudit.forbiddenStorageKeys).toEqual([]);
  expect(browserAudit.authCookieReadable).toBe(false);
  expect(browserAudit.credentialValuesInStorage).toEqual([]);

  const authCookie = (await page.context().cookies()).find(
    (cookie) => cookie.name === KAKIOKI_CONFIG.auth.cookieName
  );
  expect(authCookie?.httpOnly).toBe(true);
  expect(
    urls.some((url) =>
      /[?&](token|password|session|secretKey|privateKey)=/i.test(url)
    )
  ).toBe(false);
  expect(
    consoleMessages.some(
      (message) =>
        message.includes(account.password) ||
        Boolean(authCookie?.value && message.includes(authCookie.value))
    )
  ).toBe(false);
}
