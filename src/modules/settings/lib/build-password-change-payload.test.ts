import {
  deriveCredentialKeys,
  generateSalt,
  unwrapPrivateKey
} from "@/lib/client/e2e/e2ee-key-derivation";
import sodium from "libsodium-wrappers-sumo";
import { describe, expect, it } from "vitest";
import { buildPasswordChangePayload } from "./build-password-change-payload";

describe("buildPasswordChangePayload", () => {
  it("derives the current auth key from the existing salt", async () => {
    await sodium.ready;
    const privateKey = sodium.crypto_secretbox_keygen();
    const authSalt = generateSalt();

    const payload = buildPasswordChangePayload({
      privateKey,
      password: "current-password",
      newPassword: "new-password",
      authSalt
    });

    const expectedCurrentAuthKey = deriveCredentialKeys(
      "current-password",
      authSalt
    ).authKey;
    expect(payload.currentAuthKey).toBe(expectedCurrentAuthKey);
  });

  it("re-wraps the private key under a key derived from the new salt", async () => {
    await sodium.ready;
    const privateKey = sodium.crypto_secretbox_keygen();
    const authSalt = generateSalt();

    const payload = buildPasswordChangePayload({
      privateKey,
      password: "current-password",
      newPassword: "new-password",
      authSalt
    });

    const { authKey: expectedNewAuthKey, kek: newKek } = deriveCredentialKeys(
      "new-password",
      payload.newSalt
    );
    expect(payload.newAuthKey).toBe(expectedNewAuthKey);
    expect(payload.newSalt).not.toBe(authSalt);

    const recovered = unwrapPrivateKey(payload.newSecretKeyEncrypted, newKek);
    expect(recovered).toEqual(privateKey);
  });
});
