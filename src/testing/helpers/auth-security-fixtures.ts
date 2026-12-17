import { KAKIOKI_CONFIG } from "@/config/kakioki-config";
import {
  deriveLegacyWrapKey,
  getSodiumClient,
  toBase64Url
} from "@/lib/client/e2e/e2ee-key-derivation";
import { hashPassword } from "@/lib/server/security/config/config-argon";
import { neon } from "@neondatabase/serverless";
import sodium from "libsodium-wrappers-sumo";
import { randomUUID } from "node:crypto";
import { createTestEmail } from "@/testing/helpers/e2e-test-data";

let sql: ReturnType<typeof neon> | null = null;

function getSql() {
  if (!sql) {
    sql = neon(process.env.DATABASE_URL as string);
  }
  return sql;
}

export async function seedLegacyUser(password: string) {
  await getSodiumClient();
  const email = createTestEmail(`legacy-${randomUUID()}`);
  const username = `leg${randomUUID().replaceAll("-", "").slice(0, 6)}`;
  const userId = randomUUID()
    .replaceAll("-", "")
    .slice(0, KAKIOKI_CONFIG.account.userIdLength);
  const keyPair = sodium.crypto_box_keypair();
  const publicKey = toBase64Url(keyPair.publicKey);

  const salt = sodium.randombytes_buf(sodium.crypto_pwhash_SALTBYTES);
  const wrapKey = deriveLegacyWrapKey(password, toBase64Url(salt));
  const nonce = sodium.randombytes_buf(sodium.crypto_secretbox_NONCEBYTES);
  const ciphertext = sodium.crypto_secretbox_easy(
    keyPair.privateKey,
    nonce,
    wrapKey
  );
  const secretKeyEncrypted = `v1:${toBase64Url(salt)}.${toBase64Url(nonce)}.${toBase64Url(ciphertext)}`;
  const passwordHash = await hashPassword(password);
  const database = getSql();

  await database`
    INSERT INTO users (user_id, email, username, password_hash, auth_salt, public_key, secret_key_encrypted)
    VALUES (${userId}, ${email}, ${username}, ${passwordHash}, NULL, ${publicKey}, ${secretKeyEncrypted})
  `;
  return { email, username, password, userId, privateKey: keyPair.privateKey };
}

export async function getAuthSalt(email: string) {
  const database = getSql();
  const rows = (await database`
    SELECT auth_salt FROM users WHERE email = ${email} LIMIT 1
  `) as unknown as Array<{ auth_salt: string | null }>;
  return rows[0]?.auth_salt ?? undefined;
}

export async function deleteUserByEmail(email: string) {
  const database = getSql();
  await database`DELETE FROM users WHERE email = ${email}`;
}
