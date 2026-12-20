import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

describe("CSP Policy Builder", () => {
  beforeEach(() => {
    vi.resetModules();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("generates a unique nonce per call", async () => {
    const { generateNonce } = await import("@/lib/security/csp");
    const nonce1 = generateNonce();
    const nonce2 = generateNonce();
    expect(nonce1).not.toBe(nonce2);
    expect(nonce1).toHaveLength(32);
    expect(nonce2).toHaveLength(32);
    expect(nonce1).toMatch(/^[a-f0-9]{32}$/);
  });

  it("builds policy with nonce in script-src", async () => {
    const { buildCspPolicy } = await import("@/lib/security/csp");
    const nonce = "test-nonce-1234567890123456";
    const policy = buildCspPolicy(nonce);
    expect(policy).toContain(`'nonce-${nonce}'`);
    expect(policy).toContain("script-src");
  });

  it("does not include unsafe-inline in script-src", async () => {
    const { buildCspPolicy } = await import("@/lib/security/csp");
    const nonce = "test-nonce-1234567890123456";
    const policy = buildCspPolicy(nonce);
    const scriptSrcMatch = policy.match(/script-src\s+([^;]+);/);
    expect(scriptSrcMatch).not.toBeNull();
    const scriptSrc = scriptSrcMatch![1];
    expect(scriptSrc).not.toContain("'unsafe-inline'");
  });

  it("includes strict-dynamic and wasm-unsafe-eval in script-src", async () => {
    const { buildCspPolicy } = await import("@/lib/security/csp");
    const nonce = "test-nonce-1234567890123456";
    const policy = buildCspPolicy(nonce);
    expect(policy).toContain("'strict-dynamic'");
    expect(policy).toContain("'wasm-unsafe-eval'");
  });

  it("includes unsafe-eval in script-src only in development", async () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.resetModules();
    const { buildCspPolicy: buildCspPolicyDev } =
      await import("@/lib/security/csp");
    const nonce = "test-nonce-1234567890123456";
    const policyDev = buildCspPolicyDev(nonce);
    expect(policyDev).toContain("'unsafe-eval'");

    vi.stubEnv("NODE_ENV", "production");
    vi.resetModules();
    const { buildCspPolicy: buildCspPolicyProd } =
      await import("@/lib/security/csp");
    const policyProd = buildCspPolicyProd(nonce);
    expect(policyProd).not.toContain("'unsafe-eval'");
  });

  it("includes unsafe-inline in style-src", async () => {
    const { buildCspPolicy } = await import("@/lib/security/csp");
    const nonce = "test-nonce-1234567890123456";
    const policy = buildCspPolicy(nonce);
    expect(policy).toContain("style-src 'self' 'unsafe-inline';");
  });

  it("includes blob: and data: in img-src", async () => {
    const { buildCspPolicy } = await import("@/lib/security/csp");
    const nonce = "test-nonce-1234567890123456";
    const policy = buildCspPolicy(nonce);
    expect(policy).toContain("img-src 'self' blob: data: https:");
  });

  it("includes blob: in media-src", async () => {
    const { buildCspPolicy } = await import("@/lib/security/csp");
    const nonce = "test-nonce-1234567890123456";
    const policy = buildCspPolicy(nonce);
    expect(policy).toContain("media-src 'self' blob:");
  });

  it("includes blob: in worker-src", async () => {
    const { buildCspPolicy } = await import("@/lib/security/csp");
    const nonce = "test-nonce-1234567890123456";
    const policy = buildCspPolicy(nonce);
    expect(policy).toContain("worker-src 'self' blob:");
  });

  it("includes Ably wildcards for ably.io, ably.net and ably-realtime.com in connect-src with both wss and https", async () => {
    const { buildCspPolicy } = await import("@/lib/security/csp");
    const nonce = "test-nonce-1234567890123456";
    const policy = buildCspPolicy(nonce);
    expect(policy).toContain("wss://*.ably.io");
    expect(policy).toContain("https://*.ably.io");
    expect(policy).toContain("wss://*.ably.net");
    expect(policy).toContain("https://*.ably.net");
    expect(policy).toContain("wss://*.ably-realtime.com");
    expect(policy).toContain("https://*.ably-realtime.com");
  });

  it("does not include any embed host in frame-src", async () => {
    const { buildCspPolicy } = await import("@/lib/security/csp");
    const nonce = "test-nonce-1234567890123456";
    const policy = buildCspPolicy(nonce);
    const frameSrcMatch = policy.match(/frame-src\s+([^;]+);/);
    expect(frameSrcMatch).not.toBeNull();
    const frameSrc = frameSrcMatch![1];
    expect(frameSrc).toBe("'none'");
  });

  it("does not include Spotify embed host in frame-src", async () => {
    const { buildCspPolicy } = await import("@/lib/security/csp");
    const nonce = "test-nonce-1234567890123456";
    const policy = buildCspPolicy(nonce);
    const frameSrcMatch = policy.match(/frame-src\s+([^;]+);/);
    expect(frameSrcMatch).not.toBeNull();
    const frameSrc = frameSrcMatch![1];
    expect(frameSrc).toBe("'none'");
    expect(frameSrc).not.toContain("https://open.spotify.com");
  });

  it("includes security directives: object-src none, base-uri none, form-action self, frame-ancestors none", async () => {
    const { buildCspPolicy } = await import("@/lib/security/csp");
    const nonce = "test-nonce-1234567890123456";
    const policy = buildCspPolicy(nonce);
    expect(policy).toContain("object-src 'none';");
    expect(policy).toContain("base-uri 'none';");
    expect(policy).toContain("form-action 'self';");
    expect(policy).toContain("frame-ancestors 'none';");
  });

  it("includes upgrade-insecure-requests only in production", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.resetModules();
    const { buildCspPolicy: buildCspPolicyProd } =
      await import("@/lib/security/csp");
    const nonce = "test-nonce-1234567890123456";
    const policyProd = buildCspPolicyProd(nonce);
    expect(policyProd).toContain("upgrade-insecure-requests;");

    vi.stubEnv("NODE_ENV", "development");
    vi.resetModules();
    const { buildCspPolicy: buildCspPolicyDev } =
      await import("@/lib/security/csp");
    const policyDev = buildCspPolicyDev(nonce);
    expect(policyDev).not.toContain("upgrade-insecure-requests");
  });

  it("has no duplicate directives", async () => {
    const { buildCspPolicy } = await import("@/lib/security/csp");
    const nonce = "test-nonce-1234567890123456";
    const policy = buildCspPolicy(nonce);
    const directives = policy
      .split(";")
      .map((d) => d.trim())
      .filter(Boolean);
    const directiveNames = directives.map((d) => d.split(" ")[0]);
    const uniqueNames = new Set(directiveNames);
    expect(directiveNames.length).toBe(uniqueNames.size);
  });

  it("buildEnforcedCspPolicy returns minimal security directives", async () => {
    const { buildEnforcedCspPolicy } = await import("@/lib/security/csp");
    const policy = buildEnforcedCspPolicy();
    expect(policy).toContain("object-src 'none';");
    expect(policy).toContain("base-uri 'none';");
    expect(policy).toContain("form-action 'self';");
    expect(policy).toContain("frame-ancestors 'none';");
    const directives = policy
      .split(";")
      .map((d) => d.trim())
      .filter(Boolean);
    expect(directives.length).toBe(4);
  });
});
