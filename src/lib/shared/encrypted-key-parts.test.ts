import {
  fromBase64Url,
  toBase64Url
} from "@/lib/client/e2e/e2ee-key-derivation";
import sodium from "libsodium-wrappers-sumo";
import { describe, expect, it } from "vitest";
import {
  decodeV2KeyParts,
  isAuthKey32,
  isBase64UrlOfByteLength,
  isPublicKey32,
  isSalt,
  isWellFormedV2Key
} from "./encrypted-key-parts";

describe("encrypted key part validation", () => {
  it("accepts a 32-byte base64url public key and rejects bad input", () => {
    const valid = toBase64Url(sodium.randombytes_buf(32));
    expect(isPublicKey32(valid)).toBe(true);

    expect(isPublicKey32(toBase64Url(sodium.randombytes_buf(31)))).toBe(false);
    expect(isPublicKey32("not base64 !")).toBe(false);
    expect(isPublicKey32("")).toBe(false);
    expect(isPublicKey32(undefined)).toBe(false);
    expect(isPublicKey32(123)).toBe(false);
  });

  it("accepts a well-formed v2 key and rejects malformed input", () => {
    const nonce = toBase64Url(sodium.randombytes_buf(24));
    const ciphertext = toBase64Url(sodium.randombytes_buf(48));
    const valid = `v2:${nonce}.${ciphertext}`;
    expect(isWellFormedV2Key(valid)).toBe(true);

    expect(isWellFormedV2Key(`v1:${nonce}.${ciphertext}`)).toBe(false);
    expect(isWellFormedV2Key(`v2:${nonce}`)).toBe(false);
    expect(isWellFormedV2Key(`v2:${nonce}.${ciphertext}.extra`)).toBe(false);
    expect(isWellFormedV2Key(`v2:.${ciphertext}`)).toBe(false);
    expect(isWellFormedV2Key(`v2:${nonce}.`)).toBe(false);
    expect(isWellFormedV2Key(`v2:${nonce}.bad value!`)).toBe(false);
    expect(isWellFormedV2Key("not-a-key")).toBe(false);
    expect(isWellFormedV2Key(undefined)).toBe(false);
  });

  it("checks exact decoded byte lengths for authKey and salt", () => {
    expect(isAuthKey32(toBase64Url(sodium.randombytes_buf(32)))).toBe(true);
    expect(isAuthKey32(toBase64Url(sodium.randombytes_buf(31)))).toBe(false);
    expect(isAuthKey32(toBase64Url(sodium.randombytes_buf(33)))).toBe(false);
    expect(isAuthKey32("short")).toBe(false);
    expect(isAuthKey32(undefined)).toBe(false);

    expect(isSalt(toBase64Url(sodium.randombytes_buf(16)))).toBe(true);
    expect(isSalt(toBase64Url(sodium.randombytes_buf(15)))).toBe(false);
    expect(isSalt(toBase64Url(sodium.randombytes_buf(17)))).toBe(false);
    expect(isSalt("short")).toBe(false);
    expect(isSalt(null)).toBe(false);

    expect(
      isBase64UrlOfByteLength(toBase64Url(sodium.randombytes_buf(8)), 8)
    ).toBe(true);
    expect(
      isBase64UrlOfByteLength(toBase64Url(sodium.randombytes_buf(8)), 9)
    ).toBe(false);
    expect(isBase64UrlOfByteLength("not base64 !", 8)).toBe(false);
    expect(isBase64UrlOfByteLength("", 8)).toBe(false);
  });

  it("rejects v2 keys with wrong nonce or ciphertext lengths", () => {
    const nonce24 = toBase64Url(sodium.randombytes_buf(24));
    const ciphertext48 = toBase64Url(sodium.randombytes_buf(48));
    expect(isWellFormedV2Key(`v2:${nonce24}.${ciphertext48}`)).toBe(true);
    expect(
      isWellFormedV2Key(
        `v2:${toBase64Url(sodium.randombytes_buf(23))}.${ciphertext48}`
      )
    ).toBe(false);
    expect(
      isWellFormedV2Key(
        `v2:${toBase64Url(sodium.randombytes_buf(25))}.${ciphertext48}`
      )
    ).toBe(false);
    expect(
      isWellFormedV2Key(
        `v2:${nonce24}.${toBase64Url(sodium.randombytes_buf(47))}`
      )
    ).toBe(false);
    expect(
      isWellFormedV2Key(
        `v2:${nonce24}.${toBase64Url(sodium.randombytes_buf(49))}`
      )
    ).toBe(false);
  });

  it("decodes v2 parts into nonce and ciphertext bytes", () => {
    const nonce = sodium.randombytes_buf(24);
    const ciphertext = sodium.randombytes_buf(48);
    const decoded = decodeV2KeyParts(
      `v2:${toBase64Url(nonce)}.${toBase64Url(ciphertext)}`,
      "bad",
      fromBase64Url
    );
    expect(decoded.version).toBe("v2");
    expect(decoded.nonce).toEqual(nonce);
    expect(decoded.ciphertext).toEqual(ciphertext);
  });
});
