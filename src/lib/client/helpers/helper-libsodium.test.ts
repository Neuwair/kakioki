import sodium from "libsodium-wrappers-sumo";
import { afterEach, describe, expect, it } from "vitest";
import {
  deriveKEK,
  deriveMasterKey,
  generateSalt,
  unwrapPrivateKey,
  wrapPrivateKey
} from "../e2e/e2ee-key-derivation";
import {
  clearStoredPrivateKey,
  decryptTextWithSharedKey,
  deriveSharedKey,
  E2EELockedError,
  encryptTextWithSharedKey,
  ensurePrivateKey,
  ensurePrivateKeyAvailable,
  getE2EELockState,
  syncE2EELockState
} from "./helper-libsodium";

function wrapWithPassword(privateKey: Uint8Array, password: string) {
  const salt = generateSalt();
  const masterKey = deriveMasterKey(password, salt);
  const kek = deriveKEK(masterKey);
  return { salt, wrapped: wrapPrivateKey(privateKey, kek) };
}

describe("message encryption helpers", () => {
  afterEach(() => {
    clearStoredPrivateKey();
  });

  it("round-trips Unicode plaintext and rejects tampered ciphertext", async () => {
    await sodium.ready;
    const key = sodium.crypto_secretbox_keygen();
    const encrypted = await encryptTextWithSharedKey(key, "hallo!");

    await expect(
      decryptTextWithSharedKey(key, encrypted.ciphertext, encrypted.nonce)
    ).resolves.toBe("hallo!");

    const ciphertext = sodium.from_base64(
      encrypted.ciphertext,
      sodium.base64_variants.URLSAFE_NO_PADDING
    );
    ciphertext[0] ^= 1;
    const tampered = sodium.to_base64(
      ciphertext,
      sodium.base64_variants.URLSAFE_NO_PADDING
    );
    await expect(
      decryptTextWithSharedKey(key, tampered, encrypted.nonce)
    ).rejects.toThrow();
    await expect(
      decryptTextWithSharedKey(
        sodium.crypto_secretbox_keygen(),
        encrypted.ciphertext,
        encrypted.nonce
      )
    ).rejects.toThrow();
  });

  it("derives the same session key from each participant's side", async () => {
    await sodium.ready;
    const alice = sodium.crypto_kx_keypair();
    const bob = sodium.crypto_kx_keypair();
    const encode = (value: Uint8Array) =>
      sodium.to_base64(value, sodium.base64_variants.URLSAFE_NO_PADDING);

    const aliceWrap = wrapWithPassword(alice.privateKey, "alice key password");
    await ensurePrivateKey(
      "alice key password",
      aliceWrap.salt,
      aliceWrap.wrapped
    );
    const aliceKey = await deriveSharedKey(
      1,
      2,
      encode(bob.publicKey),
      encode(alice.publicKey)
    );

    clearStoredPrivateKey();
    const bobWrap = wrapWithPassword(bob.privateKey, "bob key password");
    await ensurePrivateKey("bob key password", bobWrap.salt, bobWrap.wrapped);
    const bobKey = await deriveSharedKey(
      2,
      1,
      encode(alice.publicKey),
      encode(bob.publicKey)
    );

    expect(aliceKey).toEqual(bobKey);
  });

  it("tracks the E2EE lock state and blocks key access until unlocked", async () => {
    await sodium.ready;
    const keypair = sodium.crypto_kx_keypair();
    const { salt, wrapped } = wrapWithPassword(
      keypair.privateKey,
      "key password"
    );

    expect(syncE2EELockState(null)).toBe("unauthenticated");
    expect(getE2EELockState()).toBe("unauthenticated");
    await expect(ensurePrivateKeyAvailable()).rejects.toBeInstanceOf(
      E2EELockedError
    );

    expect(syncE2EELockState(wrapped)).toBe("locked");
    expect(getE2EELockState()).toBe("locked");

    await ensurePrivateKey("key password", salt, wrapped);
    expect(getE2EELockState()).toBe("unlocked");
    await expect(ensurePrivateKeyAvailable()).resolves.toBeInstanceOf(
      Uint8Array
    );

    clearStoredPrivateKey();
    expect(getE2EELockState()).toBe("unauthenticated");
  });

  it("unwraps a v2 private key only with the correct password", async () => {
    await sodium.ready;
    const keypair = sodium.crypto_box_keypair();
    const { salt, wrapped } = wrapWithPassword(
      keypair.privateKey,
      "correct horse battery"
    );

    const kek = deriveKEK(deriveMasterKey("correct horse battery", salt));
    expect(unwrapPrivateKey(wrapped, kek)).toEqual(keypair.privateKey);

    const wrongKek = deriveKEK(deriveMasterKey("incorrect password", salt));
    await expect(
      ensurePrivateKey("incorrect password", salt, wrapped)
    ).rejects.toThrow();
    expect(() => unwrapPrivateKey(wrapped, wrongKek)).toThrow();
    expect(() => unwrapPrivateKey("not-a-key-payload", kek)).toThrow();
  });
});
