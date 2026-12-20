import { KAKIOKI_CONFIG } from "@/config/kakioki-config";

const ABLY_WILDCARDS = [
  KAKIOKI_CONFIG.csp.ably.ioWildcard,
  KAKIOKI_CONFIG.csp.ably.netWildcard,
  KAKIOKI_CONFIG.csp.ably.realtimeWildcard
] as const;

const CONNECT_SRC_HOSTS = [
  ...ABLY_WILDCARDS.flatMap((w) => [`wss://${w}`, `https://${w}`])
] as const;

function buildConnectSrc(): string {
  const hosts = ["'self'", ...CONNECT_SRC_HOSTS];
  return `connect-src ${hosts.join(" ")};`;
}

function buildFrameSrc(): string {
  return "frame-src 'none';";
}

function buildImgSrc(): string {
  const hosts = ["'self'", "blob:", "data:", "https:"];
  return `img-src ${hosts.join(" ")};`;
}

function buildMediaSrc(): string {
  return "media-src 'self' blob:;";
}

function buildFontSrc(): string {
  return "font-src 'self';";
}

function buildWorkerSrc(): string {
  return "worker-src 'self' blob:;";
}

function buildManifestSrc(): string {
  return "manifest-src 'self';";
}

function buildObjectSrc(): string {
  return "object-src 'none';";
}

function buildBaseUri(): string {
  return "base-uri 'none';";
}

function buildFormAction(): string {
  return "form-action 'self';";
}

function buildFrameAncestors(): string {
  return "frame-ancestors 'none';";
}

function buildUpgradeInsecureRequests(): string {
  if (process.env.NODE_ENV === "production") {
    return "upgrade-insecure-requests;";
  }
  return "";
}

function buildScriptSrc(nonce: string): string {
  const isDev = process.env.NODE_ENV !== "production";
  const parts = [
    "'self'",
    `'nonce-${nonce}'`,
    "'strict-dynamic'",
    "'wasm-unsafe-eval'"
  ];
  if (isDev) {
    parts.push("'unsafe-eval'");
  }
  return `script-src ${parts.join(" ")};`;
}

function buildStyleSrc(): string {
  return "style-src 'self' 'unsafe-inline';";
}

function buildDefaultSrc(): string {
  return "default-src 'self';";
}

export function buildCspPolicy(nonce: string): string {
  const directives = [
    buildDefaultSrc(),
    buildScriptSrc(nonce),
    buildStyleSrc(),
    buildImgSrc(),
    buildMediaSrc(),
    buildFontSrc(),
    buildConnectSrc(),
    buildFrameSrc(),
    buildWorkerSrc(),
    buildManifestSrc(),
    buildObjectSrc(),
    buildBaseUri(),
    buildFormAction(),
    buildFrameAncestors(),
    buildUpgradeInsecureRequests()
  ].filter(Boolean);

  return directives.join(" ");
}

export function generateNonce(): string {
  const array = new Uint8Array(16);
  crypto.getRandomValues(array);
  return Array.from(array, (byte) => byte.toString(16).padStart(2, "0")).join(
    ""
  );
}

export function buildEnforcedCspPolicy(): string {
  return [
    buildObjectSrc(),
    buildBaseUri(),
    buildFormAction(),
    buildFrameAncestors()
  ].join(" ");
}

export type {} from "@/config/kakioki-config";
