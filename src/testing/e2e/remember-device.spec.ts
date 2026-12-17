import { KAKIOKI_CONFIG } from "@/config/kakioki-config";
import { createTestAccount, signIn } from "@/testing/helpers/e2e-auth";
import { createTestPassword } from "@/testing/helpers/e2e-test-data";
import { changePassword } from "@/testing/helpers/settings-test-actions";
import { baseURL } from "@/testing/helpers/test-server";
import {
  expect,
  test,
  type APIRequestContext,
  type Page
} from "@playwright/test";

const TEST_TIMEOUTS = KAKIOKI_CONFIG.testing.timeouts;
const REMEMBERED_KEY_STORE_CONFIG = KAKIOKI_CONFIG.rememberedKeyStore;

type StoredRecordSnapshot = {
  userId: number;
  keyIsCryptoKey: boolean;
  keyExtractable: boolean;
  iv: string;
  ciphertext: string;
};

async function readRememberedRecord(
  page: Page
): Promise<StoredRecordSnapshot | null> {
  return page.evaluate(
    async ({ dbName, dbVersion, storeName, recordKey }) => {
      const bytesToBase64Url = (bytes: Uint8Array) =>
        btoa(String.fromCharCode(...bytes))
          .replaceAll("+", "-")
          .replaceAll("/", "_")
          .replace(/=+$/, "");
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open(dbName, dbVersion);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      try {
        const record = await new Promise<{
          userId: number;
          key: CryptoKey;
          iv: Uint8Array;
          ciphertext: ArrayBuffer;
        } | null>((resolve, reject) => {
          const tx = db.transaction(storeName, "readonly");
          const request = tx.objectStore(storeName).get(recordKey);
          request.onsuccess = () => resolve(request.result ?? null);
          request.onerror = () => reject(request.error);
        });
        if (!record) {
          return null;
        }
        return {
          userId: record.userId,
          keyIsCryptoKey: record.key instanceof CryptoKey,
          keyExtractable: record.key.extractable,
          iv: bytesToBase64Url(record.iv),
          ciphertext: bytesToBase64Url(new Uint8Array(record.ciphertext))
        };
      } finally {
        db.close();
      }
    },
    {
      dbName: REMEMBERED_KEY_STORE_CONFIG.databaseName,
      dbVersion: REMEMBERED_KEY_STORE_CONFIG.databaseVersion,
      storeName: REMEMBERED_KEY_STORE_CONFIG.storeName,
      recordKey: REMEMBERED_KEY_STORE_CONFIG.recordKey
    }
  );
}

async function createRememberedSession(page: Page, api: APIRequestContext) {
  const { account } = await createTestAccount(api);
  await signIn(page, account);
  await expect(page).toHaveURL(/\/chat$/);
  return account;
}

async function logoutAndExpectRecordCleared(page: Page) {
  await page.getByRole("button", { name: "Log out" }).click();
  await page.waitForURL(`${baseURL}/`);
  await expect.poll(async () => await readRememberedRecord(page)).toBeNull();
}

test("reload keeps the session unlocked when the device is remembered", async ({
  page,
  request
}) => {
  test.setTimeout(TEST_TIMEOUTS.test.extended);
  const account = await createRememberedSession(page, request);
  await expect(page.locator("#e2ee-unlock-password")).toBeHidden();

  await page.reload();

  await expect(page).toHaveURL(/\/chat$/);
  await expect(page.locator("#e2ee-unlock-password")).toBeHidden();
  const record = await readRememberedRecord(page);
  expect(record?.userId).toBe(account.id);
});

test("the remembered record holds no raw private key bytes", async ({
  page,
  request
}) => {
  test.setTimeout(TEST_TIMEOUTS.test.extended);
  const account = await createRememberedSession(page, request);

  const record = await readRememberedRecord(page);
  expect(record).not.toBeNull();
  expect(record?.keyIsCryptoKey).toBe(true);
  expect(record?.keyExtractable).toBe(false);
  expect(record?.userId).toBe(account.id);
  const encodedRecord = `${record?.iv}.${record?.ciphertext}`;
  expect(encodedRecord).not.toContain(account.privateKey);
});

test("the remembered record is removed after logout", async ({
  page,
  request
}) => {
  test.setTimeout(TEST_TIMEOUTS.test.extended);
  const account = await createRememberedSession(page, request);
  await expect
    .poll(async () => (await readRememberedRecord(page))?.userId ?? null)
    .toBe(account.id);

  await logoutAndExpectRecordCleared(page);
});

test("the remembered record is removed after another session changes the password", async ({
  browser,
  playwright
}) => {
  test.setTimeout(TEST_TIMEOUTS.test.long);
  const api = await playwright.request.newContext({ baseURL });
  const contextA = await browser.newContext();
  const contextB = await browser.newContext();
  try {
    const { account } = await createTestAccount(api);
    const pageA = await contextA.newPage();
    const pageB = await contextB.newPage();
    await signIn(pageB, account);
    await signIn(pageA, account);
    await expect
      .poll(async () => (await readRememberedRecord(pageA))?.userId ?? null, {
        timeout: TEST_TIMEOUTS.assertion.extended
      })
      .toBe(account.id);

    await pageB.goto("/settings");
    await expect(pageB.locator("#e2ee-unlock-password")).toBeHidden();
    await changePassword(pageB, account.password, createTestPassword("New"));

    await pageA.reload();

    await expect.poll(async () => await readRememberedRecord(pageA)).toBeNull();
    await expect(pageA).toHaveURL(`${baseURL}/`);
  } finally {
    await Promise.all([contextA.close(), contextB.close(), api.dispose()]);
  }
});

test("a password change keeps the remembered device unlocked", async ({
  page,
  playwright
}) => {
  test.setTimeout(TEST_TIMEOUTS.test.long);
  const api = await playwright.request.newContext({ baseURL });
  try {
    const account = await createRememberedSession(page, api);

    await page.goto("/settings");
    await expect(page.locator("#e2ee-unlock-password")).toBeHidden();
    const newPassword = createTestPassword("New");
    await changePassword(page, account.password, newPassword);

    await page.reload();

    await expect(page.locator("#e2ee-unlock-password")).toBeHidden();
    await expect
      .poll(async () => (await readRememberedRecord(page))?.userId ?? null)
      .toBe(account.id);

    await page.goto("/chat");
    await logoutAndExpectRecordCleared(page);

    await signIn(page, { email: account.email, password: newPassword });
    await expect(page).toHaveURL(/\/chat$/);
    await expect(page.locator("end-to-end-unlock-password")).toBeHidden();
    await expect
      .poll(async () => (await readRememberedRecord(page))?.userId ?? null)
      .toBe(account.id);
  } finally {
    await api.dispose();
  }
});

test("a remembered key is not restored for a different user", async ({
  page,
  playwright
}) => {
  test.setTimeout(TEST_TIMEOUTS.test.extended);
  const apiA = await playwright.request.newContext({ baseURL });
  const apiB = await playwright.request.newContext({ baseURL });
  try {
    const { account: accountA } = await createTestAccount(apiA, "a");
    const { account: accountB } = await createTestAccount(apiB, "b");
    await signIn(page, accountA);
    await expect
      .poll(async () => (await readRememberedRecord(page))?.userId ?? null)
      .toBe(accountA.id);

    const swapResponse = await page.request.post(`${baseURL}/api/auth/login`, {
      data: { email: accountB.email, authKey: accountB.authKey }
    });
    expect(swapResponse.status()).toBe(200);

    await page.reload();

    await expect.poll(async () => await readRememberedRecord(page)).toBeNull();
    await expect(page.locator("#e2ee-unlock-password")).toBeVisible();
  } finally {
    await Promise.all([apiA.dispose(), apiB.dispose()]);
  }
});
