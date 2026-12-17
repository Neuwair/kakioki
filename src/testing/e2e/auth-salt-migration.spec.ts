import { KAKIOKI_CONFIG } from "@/config/kakioki-config";
import { KAKIOKI_TEST_CONFIG } from "@/config/kakioki-test-config";
import {
  deriveAuthKey,
  deriveKEK,
  deriveMasterKey,
  generateSalt,
  toBase64Url,
  wrapPrivateKey
} from "@/lib/client/e2e/e2ee-key-derivation";
import { logout } from "@/testing/helpers/auth-security-actions";
import {
  deleteUserByEmail,
  getAuthSalt,
  seedLegacyUser
} from "@/testing/helpers/auth-security-fixtures";
import { createTestAccount } from "@/testing/helpers/e2e-auth";
import {
  createTestEmail,
  createTestPassword
} from "@/testing/helpers/e2e-test-data";
import { baseURL } from "@/testing/helpers/test-server";
import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";

const TEST_TIMEOUTS = KAKIOKI_CONFIG.testing.timeouts;

test.describe.configure({ timeout: TEST_TIMEOUTS.test.extended });

test("salt endpoint is enumeration-safe across unknown and new accounts", async ({
  playwright
}) => {
  const api = await playwright.request.newContext({ baseURL });
  try {
    const { account } = await createTestAccount(api);
    const unknownEmail = createTestEmail(`nobody-${randomUUID()}`);
    const known = await api.get(
      `${KAKIOKI_TEST_CONFIG.AUTH_SECURITY_ROUTES.salt}?email=${encodeURIComponent(account.email)}`
    );
    const unknown = await api.get(
      `${KAKIOKI_TEST_CONFIG.AUTH_SECURITY_ROUTES.salt}?email=${encodeURIComponent(unknownEmail)}`
    );

    expect(known.status()).toBe(200);
    expect(unknown.status()).toBe(200);

    const knownBody = await known.json();
    const unknownBody = await unknown.json();
    expect(Object.keys(knownBody).sort()).toEqual(["keyVersion", "salt"]);
    expect(Object.keys(unknownBody).sort()).toEqual(["keyVersion", "salt"]);
    expect(knownBody.keyVersion).toBe(2);
    expect(unknownBody.keyVersion).toBe(2);
    expect(typeof knownBody.salt).toBe("string");
    expect(typeof unknownBody.salt).toBe("string");
    expect(knownBody.salt.length).toBeGreaterThan(0);
    expect(unknownBody.salt.length).toBeGreaterThan(0);
  } finally {
    await api.dispose();
  }
});

test("legacy account migrates once then rejects raw-password login", async ({
  playwright
}) => {
  test.setTimeout(TEST_TIMEOUTS.test.authMigration);
  const api = await playwright.request.newContext({ baseURL });
  const password = createTestPassword("Legacy");
  let seeded: Awaited<ReturnType<typeof seedLegacyUser>> | null = null;
  try {
    seeded = await seedLegacyUser(password);

    const rawLogin = await api.post(
      KAKIOKI_TEST_CONFIG.AUTH_SECURITY_ROUTES.login,
      {
        data: { email: seeded.email, password }
      }
    );
    expect(rawLogin.status()).toBe(200);
    const rawBody = await rawLogin.json();
    expect(rawBody.user.keyVersion).toBe(1);
    expect(rawBody.user.authSalt).toBeUndefined();

    const newSalt = generateSalt();
    const newMaster = deriveMasterKey(password, newSalt);
    const newAuthKey = toBase64Url(deriveAuthKey(newMaster));
    const newKek = deriveKEK(newMaster);
    const newWrapped = wrapPrivateKey(seeded.privateKey, newKek);

    const migrate = await api.post(
      KAKIOKI_TEST_CONFIG.AUTH_SECURITY_ROUTES.migrate,
      {
        data: {
          authKey: newAuthKey,
          salt: newSalt,
          publicKey: rawBody.user.publicKey,
          secretKeyEncrypted: newWrapped
        }
      }
    );
    expect(migrate.status()).toBe(200);
    expect((await migrate.json()).migrated).toBe(true);

    expect(await getAuthSalt(seeded.email)).toBe(newSalt);

    const rejectedRaw = await api.post(
      KAKIOKI_TEST_CONFIG.AUTH_SECURITY_ROUTES.login,
      {
        data: { email: seeded.email, password }
      }
    );
    expect(rejectedRaw.status()).toBe(401);

    const v2Login = await api.post(
      KAKIOKI_TEST_CONFIG.AUTH_SECURITY_ROUTES.login,
      {
        data: { email: seeded.email, authKey: newAuthKey }
      }
    );
    expect(v2Login.status()).toBe(200);
    expect((await v2Login.json()).user.keyVersion).toBe(2);

    await logout(api);
  } finally {
    if (seeded) await deleteUserByEmail(seeded.email);
    await api.dispose();
  }
});
