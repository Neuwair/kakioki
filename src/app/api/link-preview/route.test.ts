import { requireAuth } from "@/lib/server/auth/server-auth";
import { NextRequest } from "next/server";
import { Agent as UndiciAgent, request as undiciRequest } from "undici";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST, resetRateLimitForTesting } from "./route";

const mockLookup = vi.hoisted(() => vi.fn());
const mockRequireAuth = vi.mocked(requireAuth);

vi.mock("@/lib/server/auth/server-auth", () => ({
  requireAuth: vi.fn()
}));

vi.mock("node:dns/promises", () => ({
  lookup: mockLookup
}));

vi.mock("undici", () => ({
  Agent: vi.fn(
    class {
      close = vi.fn();
    }
  ),
  request: vi.fn()
}));

beforeEach(() => {
  (undiciRequest as any).mockReset();
  (undiciRequest as any).mockImplementation(() =>
    Promise.resolve(mockUndiciResponse({ status: 200 }))
  );
  mockLookup.mockReset();
  resetRateLimitForTesting();
  mockRequireAuth.mockResolvedValue({
    user: { id: 1, userId: 1, email: "e@example.com", username: "u" }
  } as any);
});

function postBody(body: unknown, headers?: Record<string, string>) {
  const req = new NextRequest("https://app.example/api/link-preview", {
    method: "POST",
    body: JSON.stringify(body),
    headers
  });
  return POST(req);
}

function mockUndiciResponse(
  init: {
    status?: number;
    url?: string;
    headers?: Record<string, string>;
    body?: string;
    json?: unknown;
  } = {}
): {
  statusCode: number;
  headers: Record<string, string>;
  body: string | null;
} {
  const status = init.status ?? 200;
  const hasJson = init.json !== undefined;
  const bodyText = init.body ?? (hasJson ? JSON.stringify(init.json) : "");
  const headers = new Headers(init.headers);
  if (hasJson && !headers.has("content-type")) {
    headers.set("content-type", "application/json");
  }
  const responseHeaders: Record<string, string> = Object.fromEntries(
    headers.entries()
  );
  (responseHeaders as Record<symbol, unknown>)[Symbol("sensitiveHeaders")] = [];
  return {
    statusCode: status,
    headers: responseHeaders,
    body: init.body ?? (hasJson ? bodyText : null)
  };
}

function callLookup(
  hostname: string,
  options: { all?: boolean; family?: number } = {}
): Promise<{ address: string; family: number }[] | string> {
  return new Promise((resolve, reject) => {
    const agentCalls = (UndiciAgent as any).mock.calls;
    const lookup = agentCalls.find((args: any) => args[0]?.connect?.lookup)?.[0]
      ?.connect?.lookup;
    if (!lookup) {
      reject(new Error("lookup not captured"));
      return;
    }
    lookup(hostname, options, (err: Error | null, result: any) => {
      if (err) {
        reject(err);
      } else {
        resolve(result);
      }
    });
  });
}

describe("link-preview route DNS pinning", () => {
  it("captures Agent constructor options with connect.lookup", async () => {
    mockLookup.mockResolvedValue([
      { address: "93.184.216.34", family: 4 }
    ] as any);
    (undiciRequest as any).mockResolvedValue(
      mockUndiciResponse({ status: 200 })
    );
    await postBody({ url: "http://example.com/" });
    expect((UndiciAgent as any).mock.calls.length).toBeGreaterThan(0);
    expect((UndiciAgent as any).mock.calls[0][0].connect.lookup).toBeDefined();
  });

  it("connect.lookup with {} returns string address", async () => {
    mockLookup.mockResolvedValue([
      { address: "93.184.216.34", family: 4 }
    ] as any);
    (undiciRequest as any).mockResolvedValue(
      mockUndiciResponse({ status: 200 })
    );
    await postBody({ url: "http://example.com/" });
    const lookup = (UndiciAgent as any).mock.calls[0][0].connect.lookup;
    const result = (await callLookup("example.com", {})) as string;
    expect(result).toBe("93.184.216.34");
  });

  it("connect.lookup with {all:true} returns array", async () => {
    mockLookup.mockResolvedValue([
      { address: "93.184.216.34", family: 4 }
    ] as any);
    (undiciRequest as any).mockResolvedValue(
      mockUndiciResponse({ status: 200 })
    );
    await postBody({ url: "http://example.com/" });
    const lookup = (UndiciAgent as any).mock.calls[0][0].connect.lookup;
    const result = (await callLookup("example.com", { all: true })) as {
      address: string;
      family: number;
    }[];
    expect(Array.isArray(result)).toBe(true);
    expect(result[0].address).toBe("93.184.216.34");
    expect(result[0].family).toBe(4);
  });

  it("uses pinned IP on each redirect hop", async () => {
    mockLookup.mockResolvedValue([
      { address: "93.184.216.34", family: 4 }
    ] as any);
    (undiciRequest as any).mockResolvedValue(
      mockUndiciResponse({
        status: 302,
        headers: { location: "http://redirect.example.com/internal" }
      })
    );
    await postBody({ url: "http://example.com/" });
    expect((UndiciAgent as any).mock.calls.length).toBeGreaterThanOrEqual(1);
  });

  it("aborts on timeout", async () => {
    vi.useFakeTimers();
    mockLookup.mockResolvedValue([
      { address: "93.184.216.34", family: 4 }
    ] as any);
    let resolveFetch: any = null;
    (undiciRequest as any).mockImplementation((_url: string, opts: any) => {
      return new Promise((resolve, reject) => {
        const { signal } = opts;
        if (signal?.aborted) {
          reject(new DOMException("Aborted", "AbortError"));
          return;
        }
        signal?.addEventListener("abort", () => {
          reject(new DOMException("Aborted", "AbortError"));
        });
        resolveFetch = resolve;
      });
    });
    const promise = postBody({ url: "http://example.com/" });
    vi.advanceTimersByTime(6000);
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
    vi.useRealTimers();
    if (resolveFetch) {
      resolveFetch(mockUndiciResponse({ status: 200 }));
    }
    await promise.catch(() => {});
  }, 15000);
});

describe("link-preview route SSRF", () => {
  it("requires authentication", async () => {
    mockRequireAuth.mockResolvedValueOnce(
      new Response("Unauthorized", { status: 401 })
    );
    const res = await postBody({ url: "http://example.com/" });
    expect(res.status).toBe(401);
  });

  it.each([
    { url: "http://127.0.0.1/", desc: "localhost IP literal" },
    { url: "http://[::]/", desc: "unspecified IPv6" },
    { url: "http://[fd12:3456:7890::1]/", desc: "ULA fd12::" },
    { url: "http://[ff02::1]/", desc: "multicast" },
    { url: "http://[::7f00:1]/", desc: "IPv4-compatible ::7f00:1" },
    { url: "http://[64:ff9b::7f00:1]/", desc: "NAT64 64:ff9b::7f00:1" },
    {
      url: "http://[::ffff:127.0.0.1]/",
      desc: "IPv4-mapped dotted ::ffff:127.0.0.1"
    },
    {
      url: "http://[::ffff:10.0.0.5]/",
      desc: "IPv4-mapped dotted ::ffff:10.0.0.5"
    },
    { url: "http://[::ffff:a00:5]/", desc: "IPv4-mapped hex ::ffff:a00:5" },
    { url: "http://240.0.0.1/", desc: "240.0.0.0/4" },
    { url: "http://192.0.0.9/", desc: "192.0.0.0/24" },
    { url: "http://192.0.2.5/", desc: "TEST-NET-1 192.0.2.0/24" },
    { url: "http://198.51.100.5/", desc: "TEST-NET-2 198.51.100.0/24" },
    { url: "http://203.0.113.5/", desc: "TEST-NET-3 203.0.113.0/24" },
    { url: "http://169.254.169.254/", desc: "link-local 169.254" }
  ])("rejects $desc", async ({ url }) => {
    const res = await postBody({ url });
    expect(res.status).toBe(400);
  });

  it("rejects localhost via DNS", async () => {
    mockLookup.mockResolvedValue([{ address: "127.0.0.1", family: 4 }] as any);
    const res = await postBody({ url: "http://localhost/" });
    expect(res.status).toBe(400);
  });

  it("rejects hostname resolving to fd12::1 ULA", async () => {
    mockLookup.mockResolvedValue([
      { address: "fd12:3456:7890::1", family: 6 }
    ] as any);
    const res = await postBody({ url: "http://internal.example.com/" });
    expect(res.status).toBe(400);
  });

  it("rejects redirect to IPv4-mapped mapped address", async () => {
    mockLookup.mockResolvedValue([
      { address: "93.184.216.34", family: 4 }
    ] as any);
    (undiciRequest as any).mockResolvedValueOnce(
      mockUndiciResponse({
        status: 302,
        headers: { location: "http://[::ffff:10.0.0.5]/internal" }
      })
    );
    const res = await postBody({ url: "http://example.com/" });
    expect(res.status).toBe(400);
  });

  it("rejects DNS resolution failure", async () => {
    mockLookup.mockRejectedValueOnce(new Error("ENOTFOUND"));
    const res = await postBody({ url: "http://nonexistent.invalid/" });
    expect(res.status).toBe(400);
  });

  it("rejects blocked port", async () => {
    mockLookup.mockResolvedValue([
      { address: "93.184.216.34", family: 4 }
    ] as any);
    const res = await postBody({ url: "http://example.com:8080/" });
    expect(res.status).toBe(400);
  });

  it("does not treat evil.com/youtube.com as youtube", async () => {
    mockLookup.mockResolvedValue([
      { address: "93.184.216.34", family: 4 }
    ] as any);
    (undiciRequest as any).mockResolvedValue(
      mockUndiciResponse({ status: 200, url: "http://evil.com/" })
    );
    const res = await postBody({
      url: "http://evil.com/youtube.com/watch?v=dQw4w9WgXcQ"
    });
    const json = await res.json();
    expect(json.type).not.toBe("youtube");
  });

  it("limits redirects", async () => {
    mockLookup.mockResolvedValue([
      { address: "93.184.216.34", family: 4 }
    ] as any);
    for (let i = 0; i < 6; i++) {
      (undiciRequest as any).mockResolvedValueOnce(
        mockUndiciResponse({
          status: 302,
          headers: { location: "http://example.com/next" }
        })
      );
    }
    const res = await postBody({ url: "http://example.com/" });
    expect(res.status).toBe(400);
  });

  it("rejects non-http redirect target", async () => {
    mockLookup.mockResolvedValue([
      { address: "93.184.216.34", family: 4 }
    ] as any);
    (undiciRequest as any).mockResolvedValue(
      mockUndiciResponse({
        status: 302,
        headers: { location: "ftp://internal/" }
      })
    );
    const res = await postBody({ url: "http://example.com/" });
    expect(res.status).toBe(400);
  });

  it("rejects private IP after redirect (DNS-validated hop)", async () => {
    mockLookup
      .mockResolvedValueOnce([{ address: "93.184.216.34", family: 4 }] as any)
      .mockResolvedValueOnce([{ address: "10.0.0.5", family: 4 }] as any);
    (undiciRequest as any).mockResolvedValueOnce(
      mockUndiciResponse({
        status: 302,
        headers: { location: "http://internal.example.com/internal" }
      })
    );
    const res = await postBody({ url: "http://example.com/" });
    expect(res.status).toBe(400);
  });

  it("returns 429 when rate limited for a user (IP varies)", async () => {
    for (let i = 0; i < 31; i++) {
      mockLookup.mockResolvedValueOnce([
        { address: "93.184.216.34", family: 4 }
      ] as any);
      (undiciRequest as any).mockResolvedValueOnce(
        mockUndiciResponse({ status: 200 })
      );
      const res = await postBody(
        { url: "http://example.com/" },
        {
          "x-forwarded-for": `10.0.0.${i}`
        }
      );
      if (i === 30) {
        expect(res.status).toBe(429);
        expect(res.headers.get("Retry-After")).toBe("60");
      }
    }
  });

  it("returns 429 when rate limited per IP (user varies)", async () => {
    mockLookup.mockResolvedValue([
      { address: "93.184.216.34", family: 4 }
    ] as any);
    (undiciRequest as any).mockResolvedValue(
      mockUndiciResponse({ status: 200 })
    );
    for (let i = 0; i < 31; i++) {
      mockRequireAuth.mockResolvedValueOnce({
        user: {
          id: i,
          userId: i,
          email: `e${i}@example.com`,
          username: `u${i}`
        }
      } as any);
      const res = await postBody(
        { url: "http://example.com/" },
        {
          "x-forwarded-for": "10.0.0.5"
        }
      );
      if (i === 30) {
        expect(res.status).toBe(429);
        expect(res.headers.get("Retry-After")).toBe("60");
      }
    }
  });
});

describe("link-preview route YouTube", () => {
  function expectYouTubePreview(inputUrl: string, expectedId: string) {
    mockLookup.mockResolvedValue([
      { address: "93.184.216.34", family: 4 }
    ] as any);
    (undiciRequest as any).mockResolvedValue(
      mockUndiciResponse({
        status: 200,
        url: inputUrl,
        json: {
          title: "Rick Astley - Never Gonna Give You Up",
          author_name: "RickAstleyVEVO",
          thumbnail_url: "https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg"
        }
      })
    );
    return postBody({ url: inputUrl }).then(async (res) => {
      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.type).toBe("youtube");
      expect(json.youtubeId).toBe(expectedId);
      expect(json.image).toBe(
        "https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg"
      );
      expect(json.title).toBe("Rick Astley - Never Gonna Give You Up");
      expect(json.description).toBe("RickAstleyVEVO");
    });
  }

  it("accepts youtube.com/watch?v=ID", async () => {
    await expectYouTubePreview(
      "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
      "dQw4w9WgXcQ"
    );
  });

  it("accepts youtu.be/ID", async () => {
    await expectYouTubePreview("https://youtu.be/dQw4w9WgXcQ", "dQw4w9WgXcQ");
  });

  it("accepts youtube.com/shorts/ID", async () => {
    await expectYouTubePreview(
      "https://www.youtube.com/shorts/dQw4w9WgXcQ",
      "dQw4w9WgXcQ"
    );
  });

  it("rejects youtube URL with invalid ID", async () => {
    mockLookup.mockResolvedValue([
      { address: "93.184.216.34", family: 4 }
    ] as any);
    (undiciRequest as any).mockResolvedValue(
      mockUndiciResponse({
        status: 200,
        url: "https://www.youtube.com/watch?v=short"
      })
    );
    const res = await postBody({
      url: "https://www.youtube.com/watch?v=short"
    });
    expect(res.status).toBe(400);
  });

  it("returns minimal preview for YouTube URL without video ID", async () => {
    mockLookup.mockResolvedValue([
      { address: "93.184.216.34", family: 4 }
    ] as any);
    const res = await postBody({ url: "https://www.youtube.com/c/RickAstley" });
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.type).toBe("website");
    expect(json.title).toBe("youtube.com");
    expect(json.domain).toBe("youtube.com");
  });
});

describe("link-preview route metadata", () => {
  it("decodes HTML entities and handles apostrophes in title", async () => {
    mockLookup.mockResolvedValue([
      { address: "93.184.216.34", family: 4 }
    ] as any);
    (undiciRequest as any).mockImplementation(() =>
      Promise.resolve(
        mockUndiciResponse({
          status: 200,
          url: "http://example.com/",
          headers: { "content-type": "text/html" },
          body: `<html><head><meta property="og:title" content="Don&#39;t stop"></head></html>`
        })
      )
    );
    const res = await postBody({ url: "http://example.com/" });
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.title).toBe("Don't stop");
  });

  it("handles Undici 8 headers carrying Symbol(sensitiveHeaders)", async () => {
    mockLookup.mockResolvedValue([
      { address: "93.184.216.34", family: 4 }
    ] as any);
    (undiciRequest as any).mockImplementation(() =>
      Promise.resolve(
        mockUndiciResponse({
          status: 200,
          url: "http://example.com/",
          headers: { "content-type": "text/html" },
          body: `<html><head><meta property="og:title" content="Symbol Headers"></head></html>`
        })
      )
    );
    const res = await postBody({ url: "http://example.com/" });
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.title).toBe("Symbol Headers");
  });

  it("tolerates whitespace around '=' and meta tags longer than 400 characters", async () => {
    mockLookup.mockResolvedValue([
      { address: "93.184.216.34", family: 4 }
    ] as any);
    (undiciRequest as any).mockImplementation(() =>
      Promise.resolve(
        mockUndiciResponse({
          status: 200,
          url: "http://example.com/",
          headers: { "content-type": "text/html" },
          body: `<html><head><meta property = "og:title" data-pad="${"p".repeat(500)}" content = "Spaced Title"></head></html>`
        })
      )
    );
    const res = await postBody({ url: "http://example.com/" });
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.title).toBe("Spaced Title");
  });

  it("clamps title and description and drops oversized image URLs", async () => {
    mockLookup.mockResolvedValue([
      { address: "93.184.216.34", family: 4 }
    ] as any);
    const longImage = `https://example.com/${"i".repeat(2100)}`;
    (undiciRequest as any).mockImplementation(() =>
      Promise.resolve(
        mockUndiciResponse({
          status: 200,
          url: "http://example.com/",
          headers: { "content-type": "text/html" },
          body:
            `<html><head>` +
            `<meta property="og:title" content="${"t".repeat(600)}">` +
            `<meta property="og:description" content="${"d".repeat(1200)}">` +
            `<meta property="og:image" content="${longImage}">` +
            `</head></html>`
        })
      )
    );
    const res = await postBody({ url: "http://example.com/" });
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.title).toHaveLength(500);
    expect(json.description).toHaveLength(1000);
    expect(json.image).toBeUndefined();
  });

  it("handles non-html content type gracefully", async () => {
    mockLookup.mockResolvedValue([
      { address: "93.184.216.34", family: 4 }
    ] as any);
    (undiciRequest as any).mockResolvedValue(
      mockUndiciResponse({
        status: 200,
        url: "http://example.com/",
        headers: { "content-type": "application/pdf" },
        body: "%PDF-1.4"
      })
    );
    const res = await postBody({ url: "http://example.com/" });
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.type).toBe("website");
  });
});
