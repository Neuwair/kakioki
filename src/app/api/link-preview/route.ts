import { KAKIOKI_CONFIG } from "@/config/kakioki-config";
import { requireAuth } from "@/lib/server/auth/server-auth";
import type { LinkPreview } from "@/types/types-media";
import { NextRequest, NextResponse } from "next/server";
import { lookup as dnsLookup } from "node:dns/promises";
import net from "node:net";
import { Agent, request as undiciRequest } from "undici";

const META_SCAN_BYTES = 512 * 1024;
const MAX_REDIRECTS = 5;
const ALLOWED_PORTS = new Set([80, 443]);

class PreviewError extends Error {
  constructor(
    public status: number,
    message: string
  ) {
    super(message);
    this.name = "PreviewError";
  }
}

const ipv4BlockList = new net.BlockList();
const ipv6BlockList = new net.BlockList();

for (const cidr of KAKIOKI_CONFIG.network.blockedIpv4Cidrs) {
  const [ip, prefix] = cidr.split("/");
  ipv4BlockList.addSubnet(ip, Number(prefix));
}
for (const cidr of KAKIOKI_CONFIG.network.blockedIpv6Cidrs) {
  const [ip, prefix] = cidr.split("/");
  ipv6BlockList.addSubnet(ip, Number(prefix), "ipv6");
}

function extractIpv4FromMapped(address: string): string | null {
  if (!address.startsWith("::ffff:")) return null;
  const suffix = address.slice(7);
  if (suffix.includes(".")) return suffix;
  const match = /^(0*[0-9a-fA-F]{1,4}):(0*[0-9a-fA-F]{1,4})$/.exec(suffix);
  if (!match) return null;
  const hi = parseInt(match[1], 16);
  const lo = parseInt(match[2], 16);
  if (Number.isNaN(hi) || Number.isNaN(lo)) return null;
  return `${hi >> 8}.${hi & 0xff}.${lo >> 8}.${lo & 0xff}`;
}

function isBlockedIp(address: string): boolean {
  if (address.startsWith("::ffff:")) {
    const ipv4 = extractIpv4FromMapped(address);
    if (!ipv4) return true;
    return ipv4BlockList.check(ipv4, "ipv4");
  }
  if (address.includes(":")) {
    if (net.isIP(address) !== 6) return true;
    return ipv6BlockList.check(address, "ipv6");
  }
  if (net.isIP(address) !== 4) return true;
  return ipv4BlockList.check(address, "ipv4");
}

function stripIpv6Brackets(host: string): string {
  if (host.startsWith("[") && host.endsWith("]")) {
    return host.slice(1, -1);
  }
  return host;
}

async function resolveAndValidateHost(hostname: string): Promise<string[]> {
  const host = stripIpv6Brackets(hostname.toLowerCase());
  let addresses: string[];
  if (/^\d+\.\d+\.\d+\.\d+$/.test(host)) {
    addresses = [host];
  } else if (host.includes(":")) {
    addresses = [host];
  } else {
    const records = await dnsLookup(host, { all: true, family: 0 });
    addresses = records.map((record) => record.address);
  }
  if (addresses.length === 0) {
    throw new PreviewError(400, "Blocked host");
  }
  for (const address of addresses) {
    if (isBlockedIp(address)) {
      throw new PreviewError(400, "Blocked host");
    }
  }
  return addresses.sort((a, b) => {
    const aIsV4 = net.isIP(a) === 4;
    const bIsV4 = net.isIP(b) === 4;
    if (aIsV4 && !bIsV4) return -1;
    if (!aIsV4 && bIsV4) return 1;
    return 0;
  });
}

function createDnsPinnedAgent(resolvedIp: string): Agent {
  const family = net.isIP(resolvedIp);
  return new Agent({
    connect: {
      lookup: (_hostname, options, callback) => {
        if (options.all) {
          callback(null, [{ address: resolvedIp, family }]);
        } else {
          callback(null, resolvedIp, family);
        }
      }
    }
  });
}
function toCleanHeaders(
  headers: Record<string, unknown>
): Record<string, string> {
  const clean: Record<string, string> = {};
  for (const [key, value] of Object.entries(headers)) {
    if (Array.isArray(value)) {
      clean[key] = value
        .filter((entry): entry is string => typeof entry === "string")
        .join(", ");
    } else if (typeof value === "string") {
      clean[key] = value;
    }
  }
  return clean;
}

async function fetchWithDnsPinning(
  url: string,
  resolvedIps: string[],
  headers: Record<string, string>,
  signal?: AbortSignal
): Promise<Response> {
  let lastError: unknown;
  for (const resolvedIp of resolvedIps) {
    const agent = createDnsPinnedAgent(resolvedIp);
    try {
      const {
        statusCode,
        headers: responseHeaders,
        body
      } = await undiciRequest(url, {
        method: "GET",
        headers,
        dispatcher: agent,
        signal
      });
      const cleanHeaders = toCleanHeaders(
        responseHeaders as Record<string, unknown>
      );
      if (statusCode === 204 || statusCode === 205 || statusCode === 304) {
        return new Response(null, {
          status: statusCode,
          headers: cleanHeaders
        });
      }
      return new Response(body as any, {
        status: statusCode,
        headers: cleanHeaders
      });
    } catch (err) {
      lastError = err;
    } finally {
      agent.close?.();
    }
  }
  throw lastError;
}

const rateLimitWindowMs = 60 * 1000;
const rateLimitMax = 30;
const rateHits = new Map<string, { count: number; resetAt: number }>();
const ipRateHits = new Map<string, { count: number; resetAt: number }>();

export function resetRateLimitForTesting(): void {
  rateHits.clear();
  ipRateHits.clear();
}

function rateLimitByKey(
  hits: Map<string, { count: number; resetAt: number }>,
  key: string
): boolean {
  const now = Date.now();
  for (const [entryKey, entry] of hits.entries()) {
    if (now >= entry.resetAt) {
      hits.delete(entryKey);
    }
  }
  const entry = hits.get(key);
  if (!entry) {
    hits.set(key, { count: 1, resetAt: now + rateLimitWindowMs });
    return false;
  }
  entry.count++;
  if (entry.count > rateLimitMax) {
    return true;
  }
  return false;
}

function getClientIp(request: NextRequest): string | null {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0].trim();
  }
  return null;
}

function rateLimit(userId: string): boolean {
  return rateLimitByKey(rateHits, userId);
}

function ipRateLimit(ip: string): boolean {
  return rateLimitByKey(ipRateHits, ip);
}

function getDomain(url: URL): string {
  return url.hostname.replace(/^www\./i, "");
}

function isYouTubeHost(host: string): boolean {
  const h = host.toLowerCase();
  return h === "youtube.com" || h.endsWith(".youtube.com") || h === "youtu.be";
}

const YOUTUBE_ID_REGEX = KAKIOKI_CONFIG.linkify.youtubeIdPattern;

function extractYouTubeId(targetUrl: URL): string | null {
  const host = targetUrl.hostname.toLowerCase();
  const segments = targetUrl.pathname.split("/").filter(Boolean);
  if (host === "youtu.be") {
    return segments[0] ?? null;
  }
  if (host === "youtube.com" || host.endsWith(".youtube.com")) {
    const first = segments[0];
    if (first === "watch") {
      return targetUrl.searchParams.get("v") ?? null;
    }
    if (
      first === "shorts" ||
      first === "embed" ||
      first === "live" ||
      first === "v"
    ) {
      return segments[1] ?? null;
    }
  }
  return null;
}

function buildYouTubeThumbnail(videoId: string): string {
  return `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`;
}

const MAX_PREVIEW_TITLE_LENGTH = 500;
const MAX_PREVIEW_DESCRIPTION_LENGTH = 1000;
const MAX_PREVIEW_IMAGE_URL_LENGTH = 2048;

function clampPreviewText(
  value: string | undefined,
  maxLength: number
): string | undefined {
  return value?.slice(0, maxLength);
}

function clampPreviewImage(value: string | undefined): string | undefined {
  return value && value.length <= MAX_PREVIEW_IMAGE_URL_LENGTH
    ? value
    : undefined;
}

async function buildYouTubePreview(
  targetUrl: URL
): Promise<LinkPreview | null> {
  const videoId = extractYouTubeId(targetUrl);
  if (!videoId || !YOUTUBE_ID_REGEX.test(videoId)) {
    return null;
  }
  let title: string | undefined;
  let description: string | undefined;
  let thumbnail: string | undefined;
  const controller = new AbortController();
  const timeout = setTimeout(
    () => controller.abort(),
    KAKIOKI_CONFIG.transport.linkPreviewTimeoutMs
  );
  try {
    const endpoint = new URL("https://www.youtube.com/oembed");
    endpoint.searchParams.set("url", targetUrl.href);
    endpoint.searchParams.set("format", "json");
    const resolvedIps = await resolveAndValidateHost(endpoint.hostname);
    const response = await fetchWithDnsPinning(
      endpoint.href,
      resolvedIps,
      { Accept: "application/json" },
      controller.signal
    );
    if (response.ok) {
      const data = (await response.json()) as {
        title?: string;
        author_name?: string;
        thumbnail_url?: string;
      };
      title = data.title ?? title;
      description = data.author_name ?? description;
      thumbnail = data.thumbnail_url ?? thumbnail;
    }
  } catch {
  } finally {
    clearTimeout(timeout);
  }
  return {
    url: targetUrl.href,
    type: "youtube",
    title: clampPreviewText(title ?? "YouTube Video", MAX_PREVIEW_TITLE_LENGTH),
    description: clampPreviewText(description, MAX_PREVIEW_DESCRIPTION_LENGTH),
    image: clampPreviewImage(thumbnail ?? buildYouTubeThumbnail(videoId)),
    youtubeId: videoId,
    domain: getDomain(targetUrl)
  };
}

function safeFromCodePoint(code: number): string {
  try {
    return String.fromCodePoint(code);
  } catch {
    return "";
  }
}

function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code) => safeFromCodePoint(Number(code)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) =>
      safeFromCodePoint(parseInt(hex, 16))
    )
    .replace(/&amp;/g, "&");
}

function parseMetaAttributes(tag: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const attrPattern = /([a-zA-Z][a-zA-Z0-9-]*)\s*=\s*(["'])([\s\S]*?)\2/g;
  let match: RegExpExecArray | null;
  while ((match = attrPattern.exec(tag)) !== null) {
    attrs[match[1].toLowerCase()] = decodeHtmlEntities(match[3]);
  }
  return attrs;
}

function parseAllMeta(html: string): Map<string, string> {
  const metaMap = new Map<string, string>();
  const tagPattern = /<meta[^>]*>/gi;
  let match: RegExpExecArray | null;
  while ((match = tagPattern.exec(html)) !== null) {
    const attrs = parseMetaAttributes(match[0]);
    const property = attrs.property ?? attrs.name;
    if (property && attrs.content && !metaMap.has(property)) {
      metaMap.set(property, attrs.content);
    }
  }
  return metaMap;
}

function extractMeta(
  metaMap: Map<string, string>,
  key: string
): string | undefined {
  return metaMap.get(key);
}

function extractTitle(html: string): string | undefined {
  const match = html.match(/<title[^>]{0,400}>([^<]*)<\/title>/i);
  if (match && match[1]) {
    return decodeHtmlEntities(match[1].trim());
  }
  return undefined;
}

function toAbsoluteUrl(base: URL, value?: string): string | undefined {
  if (!value) {
    return undefined;
  }
  try {
    const url = new URL(value, base);
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      return undefined;
    }
    return url.href;
  } catch {
    return undefined;
  }
}

async function readHeadText(response: Response): Promise<string> {
  const contentType = response.headers.get("content-type") ?? "";
  if (
    !contentType.includes("text/html") &&
    !contentType.includes("application/xhtml+xml")
  ) {
    return "";
  }
  const body = response.body;
  if (!body) {
    const text = await response.text();
    return text.slice(0, META_SCAN_BYTES);
  }
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let scanned = "";
  let tail = "";
  let totalBytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > META_SCAN_BYTES) break;
      const chunk = decoder.decode(value, { stream: true });
      scanned += chunk;
      const searchText = tail + chunk;
      if (searchText.toLowerCase().includes("</head>")) {
        break;
      }
      tail = searchText.slice(-16);
    }
  } finally {
    reader.releaseLock();
    response.body?.cancel();
  }
  return scanned + decoder.decode();
}

function assertAllowedTarget(url: URL): void {
  const port = Number(url.port || (url.protocol === "https:" ? 443 : 80));
  if (!ALLOWED_PORTS.has(port)) {
    throw new PreviewError(400, "Blocked port");
  }
}

async function buildWebsitePreview(targetUrl: URL): Promise<LinkPreview> {
  const controller = new AbortController();
  const timeout = setTimeout(
    () => controller.abort(),
    KAKIOKI_CONFIG.transport.linkPreviewTimeoutMs
  );
  try {
    let currentUrl = targetUrl.href;
    let hops = 0;
    let response: Response;
    for (;;) {
      const url = new URL(currentUrl);
      const resolvedIps = await resolveAndValidateHost(url.hostname);
      assertAllowedTarget(url);
      response = await fetchWithDnsPinning(
        currentUrl,
        resolvedIps,
        {
          Accept:
            "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/118.0.0.0 Safari/537.36"
        },
        controller.signal
      );
      const location = response.headers.get("location");
      if (response.status >= 300 && response.status < 400 && location) {
        response.body?.cancel();
        let next: URL;
        try {
          next = new URL(location, currentUrl);
        } catch {
          throw new PreviewError(400, "Invalid redirect");
        }
        if (next.protocol !== "http:" && next.protocol !== "https:") {
          throw new PreviewError(400, "Invalid redirect");
        }
        currentUrl = next.href;
        hops++;
        if (hops > MAX_REDIRECTS) {
          throw new PreviewError(400, "Too many redirects");
        }
        continue;
      }
      break;
    }
    const finalUrl = new URL(currentUrl);
    const domain = getDomain(finalUrl);
    if (!response.ok) {
      return {
        url: finalUrl.href,
        type: "website",
        title: domain,
        domain
      };
    }
    const html = await readHeadText(response);
    const metaMap = parseAllMeta(html);
    const title =
      extractMeta(metaMap, "og:title") ??
      extractMeta(metaMap, "twitter:title") ??
      extractTitle(html) ??
      domain;
    const description =
      extractMeta(metaMap, "og:description") ??
      extractMeta(metaMap, "description") ??
      extractMeta(metaMap, "twitter:description");
    const rawImage =
      extractMeta(metaMap, "og:image") ?? extractMeta(metaMap, "twitter:image");
    const imageUrl = toAbsoluteUrl(finalUrl, rawImage);
    const image =
      imageUrl && /^https?:\/\//i.test(imageUrl)
        ? clampPreviewImage(imageUrl)
        : undefined;
    return {
      url: finalUrl.href,
      type: "website",
      title: clampPreviewText(title, MAX_PREVIEW_TITLE_LENGTH),
      description: clampPreviewText(
        description,
        MAX_PREVIEW_DESCRIPTION_LENGTH
      ),
      image,
      domain
    };
  } finally {
    clearTimeout(timeout);
  }
}

function ensureHttpUrl(value: string): URL {
  const trimmed = value.trim();
  const prefixed = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;
  const url = new URL(prefixed);
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("Unsupported protocol");
  }
  return url;
}

export async function POST(request: NextRequest) {
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) {
    return authResult;
  }

  const clientIp = getClientIp(request);
  if (clientIp && ipRateLimit(clientIp)) {
    return NextResponse.json(
      { error: "Rate limited" },
      { status: 429, headers: { "Retry-After": "60" } }
    );
  }
  if (rateLimit(String(authResult.user.id))) {
    return NextResponse.json(
      { error: "Rate limited" },
      { status: 429, headers: { "Retry-After": "60" } }
    );
  }

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }
  const urlValue =
    typeof raw === "object" && raw !== null
      ? (raw as { url?: string }).url
      : undefined;
  if (!urlValue || typeof urlValue !== "string") {
    return NextResponse.json({ error: "Missing url" }, { status: 400 });
  }
  let target: URL;
  try {
    target = ensureHttpUrl(urlValue);
  } catch {
    return NextResponse.json({ error: "Invalid url" }, { status: 400 });
  }
  try {
    const resolvedIps = await resolveAndValidateHost(target.hostname);
    void resolvedIps;
    assertAllowedTarget(target);
  } catch (err) {
    if (err instanceof PreviewError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Invalid url" }, { status: 400 });
  }
  if (isYouTubeHost(target.hostname)) {
    const videoId = extractYouTubeId(target);
    if (videoId && !YOUTUBE_ID_REGEX.test(videoId)) {
      return NextResponse.json(
        { error: "Invalid YouTube ID" },
        { status: 400 }
      );
    }
    if (videoId) {
      const youtubePreview = await buildYouTubePreview(target);
      if (youtubePreview) {
        return NextResponse.json(youtubePreview);
      }
    }
    return NextResponse.json({
      url: target.href,
      type: "website",
      title: getDomain(target),
      domain: getDomain(target)
    });
  }
  try {
    const websitePreview = await buildWebsitePreview(target);
    return NextResponse.json(websitePreview);
  } catch (err) {
    if (err instanceof PreviewError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Preview unavailable" }, { status: 424 });
  }
}
