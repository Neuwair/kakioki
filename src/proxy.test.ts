import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { KAKIOKI_CONFIG } from "@/config/kakioki-config";

describe("proxy middleware", () => {
  it("sets nonce-bearing CSP on request headers under CSP name, no Report-Only on request, both on response when reportOnly=true", async () => {
    (KAKIOKI_CONFIG.csp as { reportOnly: boolean }).reportOnly = true;
    const { proxy } = await import("./proxy");
    const request = new NextRequest("http://localhost/chat");
    const response = proxy(request);

    const requestCspHeader = response.headers.get(
      "x-middleware-request-content-security-policy"
    );
    const requestReportOnlyHeader = response.headers.get(
      "x-middleware-request-content-security-policy-report-only"
    );

    expect(requestCspHeader).not.toBeNull();
    expect(requestCspHeader).toMatch(/'nonce-[a-f0-9]{32}'/);
    expect(requestReportOnlyHeader).toBeNull();

    const responseReportOnlyHeader = response.headers.get(
      "Content-Security-Policy-Report-Only"
    );
    const responseEnforcedHeader = response.headers.get(
      "Content-Security-Policy"
    );

    expect(responseReportOnlyHeader).not.toBeNull();
    expect(responseReportOnlyHeader).toMatch(/'nonce-[a-f0-9]{32}'/);
    expect(responseEnforcedHeader).not.toBeNull();
    expect(responseEnforcedHeader).toBe(
      "object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none';"
    );
  });

  it("sets only full CSP on request headers under CSP name when reportOnly=false, no Report-Only header, single full CSP on response", async () => {
    vi.resetModules();
    const { KAKIOKI_CONFIG: config } = await import("@/config/kakioki-config");
    (config.csp as { reportOnly: boolean }).reportOnly = false;

    const { proxy } = await import("./proxy");
    const request = new NextRequest("http://localhost/chat");
    const response = proxy(request);

    const requestCspHeader = response.headers.get(
      "x-middleware-request-content-security-policy"
    );
    const requestReportOnlyHeader = response.headers.get(
      "x-middleware-request-content-security-policy-report-only"
    );

    expect(requestCspHeader).not.toBeNull();
    expect(requestCspHeader).toMatch(/'nonce-[a-f0-9]{32}'/);
    expect(requestReportOnlyHeader).toBeNull();

    const responseReportOnlyHeader = response.headers.get(
      "Content-Security-Policy-Report-Only"
    );
    const responseEnforcedHeader = response.headers.get(
      "Content-Security-Policy"
    );

    expect(responseReportOnlyHeader).toBeNull();
    expect(responseEnforcedHeader).not.toBeNull();
    expect(responseEnforcedHeader).toMatch(/'nonce-[a-f0-9]{32}'/);
    expect(responseEnforcedHeader).toContain("object-src 'none'");
    expect(responseEnforcedHeader).toContain("base-uri 'none'");
    expect(responseEnforcedHeader).toContain("form-action 'self'");
    expect(responseEnforcedHeader).toContain("frame-ancestors 'none'");
  });
});
