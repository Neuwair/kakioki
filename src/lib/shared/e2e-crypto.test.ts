import sodium from "libsodium-wrappers-sumo";
import { afterEach, describe, expect, it, vi } from "vitest";
import { isE2EFastCrypto, pwhashMemLimit, pwhashOpsLimit } from "./e2e-crypto";

describe("pwhash cost parameters", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("uses fast params when NEXT_PUBLIC_E2E_FAST_CRYPTO is 1", async () => {
    await sodium.ready;
    vi.stubEnv("NEXT_PUBLIC_E2E_FAST_CRYPTO", "1");

    expect(isE2EFastCrypto()).toBe(true);
    expect(pwhashOpsLimit()).toBe(1);
    expect(pwhashMemLimit()).toBe(8192);
  });

  it("uses moderate params when NEXT_PUBLIC_E2E_FAST_CRYPTO is 0", async () => {
    await sodium.ready;
    vi.stubEnv("NEXT_PUBLIC_E2E_FAST_CRYPTO", "0");

    expect(isE2EFastCrypto()).toBe(false);
    expect(pwhashOpsLimit()).toBe(sodium.crypto_pwhash_OPSLIMIT_MODERATE);
    expect(pwhashMemLimit()).toBe(sodium.crypto_pwhash_MEMLIMIT_MODERATE);
  });
});
