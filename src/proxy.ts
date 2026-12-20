import { NextRequest, NextResponse } from "next/server";
import {
  buildCspPolicy,
  buildEnforcedCspPolicy,
  generateNonce
} from "@/lib/security/csp";
import { KAKIOKI_CONFIG } from "@/config/kakioki-config";

const EXCLUDED_PREFIXES = [
  "/api/",
  "/_next/static/",
  "/_next/image/",
  "/favicon.ico"
];

function isExcluded(pathname: string): boolean {
  return EXCLUDED_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

function isPrefetch(request: NextRequest): boolean {
  return (
    request.headers.get("purpose") === "prefetch" ||
    request.headers.get("x-nextjs-prefetch") === "1"
  );
}

export function proxy(request: NextRequest): NextResponse {
  if (isExcluded(request.nextUrl.pathname) || isPrefetch(request)) {
    return NextResponse.next();
  }

  const nonce = generateNonce();
  const cspHeader = buildCspPolicy(nonce);
  const enforcedHeaderName = "Content-Security-Policy";

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set(enforcedHeaderName, cspHeader);

  const response = NextResponse.next({
    request: { headers: requestHeaders }
  });

  if (KAKIOKI_CONFIG.csp.reportOnly) {
    response.headers.set("Content-Security-Policy-Report-Only", cspHeader);
    response.headers.set(enforcedHeaderName, buildEnforcedCspPolicy());
  } else {
    response.headers.set(enforcedHeaderName, cspHeader);
  }

  return response;
}
