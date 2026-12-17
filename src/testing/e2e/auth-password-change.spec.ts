import { KAKIOKI_CONFIG } from "@/config/kakioki-config";
import { KAKIOKI_TEST_CONFIG } from "@/config/kakioki-test-config";
import {
  deriveAuthKey,
  deriveKEK,
  deriveMasterKey,
  deriveSharedKeyFromKeys,
  fromBase64Url,
  getSodiumClient,
  toBase64Url,
  unwrapPrivateKey
} from "@/lib/client/e2e/e2ee-key-derivation";
import { postMe } from "@/testing/helpers/auth-security-actions";
import { expectNoSession } from "@/testing/helpers/auth-security-assertions";
import {
  deleteUserByEmail,
  getAuthSalt
} from "@/testing/helpers/auth-security-fixtures";
import {
  createTestAccount,
  signIn,
  type TestAccount
} from "@/testing/helpers/e2e-auth";
import { createTestPassword } from "@/testing/helpers/e2e-test-data";
import { changePassword } from "@/testing/helpers/settings-test-actions";
import { baseURL } from "@/testing/helpers/test-server";
import { expect, test, type BrowserContext } from "@playwright/test";
import sodium from "libsodium-wrappers-sumo";

const TEST_TIMEOUTS = KAKIOKI_CONFIG.testing.timeouts;

test.describe.configure({ timeout: TEST_TIMEOUTS.test.extended });

test("password change revokes other sessions and preserves private key", async ({
  browser,
  playwright
}) => {
  test.setTimeout(TEST_TIMEOUTS.test.long);

  const api = await playwright.request.newContext({ baseURL });
  const apiB = await playwright.request.newContext({ baseURL });

  let context1: BrowserContext | null = null;
  let context2: BrowserContext | null = null;
  let accountA: TestAccount | null = null;
  let accountB: TestAccount | null = null;

  try {
    const resultA = await createTestAccount(api);
    accountA = resultA.account;
    const resultB = await createTestAccount(apiB);
    accountB = resultB.account;

    const {
      password: passwordA,
      authSalt: authSaltA,
      secretKeyEncrypted: secretKeyA,
      publicKey: publicKeyA,
      id: idA,
      email: emailA,
      authKey: authKeyA
    } = accountA;
    const { publicKey: publicKeyB, id: idB } = accountB;

    await getSodiumClient();

    const originalMasterKey = deriveMasterKey(passwordA, authSaltA);
    const originalKEK = deriveKEK(originalMasterKey);
    const originalPrivateKey = unwrapPrivateKey(secretKeyA, originalKEK);

    const aPublicKeyBytes = fromBase64Url(publicKeyA);
    const bPublicKeyBytes = fromBase64Url(publicKeyB);
    const isClient = idA < idB;
    const originalSharedKey = deriveSharedKeyFromKeys(
      originalPrivateKey,
      aPublicKeyBytes,
      bPublicKeyBytes,
      isClient
    );

    const testMessage = "pre-change-test-message";
    const nonce = sodium.randombytes_buf(sodium.crypto_secretbox_NONCEBYTES);
    const ciphertext = sodium.crypto_secretbox_easy(
      new TextEncoder().encode(testMessage),
      nonce,
      originalSharedKey
    );
    const encryptedCiphertext = toBase64Url(ciphertext);
    const encryptedNonce = toBase64Url(nonce);

    context1 = await browser.newContext();
    const page1 = await context1.newPage();
    await signIn(page1, { email: emailA, password: passwordA }, false);

    context2 = await browser.newContext();
    const page2 = await context2.newPage();
    await signIn(page2, { email: emailA, password: passwordA }, false);

    const me1 = await postMe(context1.request);
    expect(me1.status()).toBe(200);
    expect((await me1.json()).user).not.toBeNull();

    const me2 = await postMe(context2.request);
    expect(me2.status()).toBe(200);
    expect((await me2.json()).user).not.toBeNull();

    const newPassword = createTestPassword("New");

    await changePassword(page1, passwordA, newPassword);

    const oldLogin = await api.post(
      KAKIOKI_TEST_CONFIG.AUTH_SECURITY_ROUTES.login,
      {
        data: { email: emailA, authKey: authKeyA }
      }
    );
    expect(oldLogin.status()).toBe(401);

    const newAuthSalt = await getAuthSalt(emailA);
    expect(newAuthSalt).toBeDefined();
    if (!newAuthSalt) throw new Error("Updated auth salt not found");

    const newMasterKey = deriveMasterKey(newPassword, newAuthSalt);
    const newAuthKey = toBase64Url(deriveAuthKey(newMasterKey));

    const newLogin = await api.post(
      KAKIOKI_TEST_CONFIG.AUTH_SECURITY_ROUTES.login,
      {
        data: { email: emailA, authKey: newAuthKey }
      }
    );
    expect(newLogin.status()).toBe(200);
    const newLoginBody = await newLogin.json();
    expect(newLoginBody.user.secretKeyEncrypted).toBeDefined();
    expect(newLoginBody.user.authSalt).toBe(newAuthSalt);

    const newSecretKeyEncrypted = newLoginBody.user.secretKeyEncrypted;
    const newKEK = deriveKEK(newMasterKey);
    const newPrivateKey = unwrapPrivateKey(newSecretKeyEncrypted, newKEK);
    expect(newPrivateKey).toEqual(originalPrivateKey);

    const newSharedKey = deriveSharedKeyFromKeys(
      newPrivateKey,
      aPublicKeyBytes,
      bPublicKeyBytes,
      isClient
    );

    const decryptedBytes = sodium.crypto_secretbox_open_easy(
      fromBase64Url(encryptedCiphertext),
      fromBase64Url(encryptedNonce),
      newSharedKey
    );
    expect(decryptedBytes).not.toBeNull();
    const decrypted = new TextDecoder().decode(decryptedBytes);
    expect(decrypted).toBe(testMessage);

    await expectNoSession(await postMe(context2.request));

    const me1After = await postMe(context1.request);
    expect(me1After.status()).toBe(200);
    expect((await me1After.json()).user).not.toBeNull();
  } finally {
    await Promise.allSettled([
      context1?.close(),
      context2?.close(),
      api.dispose(),
      apiB.dispose()
    ]);

    if (accountA) await deleteUserByEmail(accountA.email);
    if (accountB) await deleteUserByEmail(accountB.email);
  }
});
