import sodium from "libsodium-wrappers-sumo";
import { describe, expect, it } from "vitest";
import { isE2EFastCrypto, pwhashMemLimit, pwhashOpsLimit } from "./e2e-crypto";

describe("pwhash cost parameters", () => {
  it("match libsodium constants for the active mode", async () => {
    await sodium.ready;
    const fast = isE2EFastCrypto();

    expect(pwhashOpsLimit()).toBe(
      fast ? 1 : sodium.crypto_pwhash_OPSLIMIT_MODERATE
    );
    expect(pwhashMemLimit()).toBe(
      fast ? 8192 : sodium.crypto_pwhash_MEMLIMIT_MODERATE
    );
  });
});
