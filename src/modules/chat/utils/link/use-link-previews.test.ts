// @vitest-environment jsdom

import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { isHttpUrl } from "./text-links";
import {
  isValidLinkPreview,
  useInputLinkPreviews,
  type UseInputLinkPreviewsReturn
} from "./use-link-previews";

const mockFetch = vi.fn();

beforeEach(() => {
  mockFetch.mockReset();
  globalThis.fetch = mockFetch as unknown as typeof fetch;
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

function successfulResponse(url: string, status = 200): Response {
  return new Response(JSON.stringify({ url, type: "website", title: "T" }), {
    status,
    headers: { "content-type": "application/json" }
  });
}

function updateAndAdvance(
  result: { current: UseInputLinkPreviewsReturn },
  url: string
) {
  act(() => {
    result.current.updateText(url);
  });
  return advance(11);
}

function pendingFetch(): (value: Response) => void {
  let resolveFetch: (value: Response) => void = () => {};
  mockFetch.mockImplementation(
    () =>
      new Promise((resolve) => {
        resolveFetch = resolve as (value: Response) => void;
      }) as Promise<Response>
  );
  return (value: Response) => resolveFetch(value);
}

function expectPreviewLoaded(
  result: { current: UseInputLinkPreviewsReturn },
  url: string
) {
  expect(result.current.linkPreviews.length).toBe(1);
  expect(result.current.linkPreviews[0].url).toBe(url);
  expect(result.current.isLoading).toBe(false);
}

function advance(ms: number): Promise<void> {
  vi.advanceTimersByTime(ms);
  return act(async () => {});
}

describe("isHttpUrl", () => {
  it.each([
    ["https://example.com", true],
    ["http://example.com", true],
    ["HTTPS://Example.com", true],
    ["ftp://example.com", false],
    ["data:text/html,<x>", false],
    ["javascript:alert(1)", false],
    ["blob:https://example.com", false],
    ["", false],
    ["/relative", false]
  ])("checks %s", (input, expected) => {
    expect(isHttpUrl(input)).toBe(expected);
  });

  it("rejects non-strings", () => {
    expect(isHttpUrl(["https://example.com"] as unknown as string)).toBe(false);
    expect(isHttpUrl(null as unknown as string)).toBe(false);
    expect(isHttpUrl(42 as unknown as string)).toBe(false);
  });
});

describe("isValidLinkPreview", () => {
  const base = {
    url: "https://example.com",
    type: "website" as const
  };

  it("accepts a valid website preview", () => {
    expect(isValidLinkPreview(base)).toBe(true);
  });

  it("accepts a valid youtube preview", () => {
    expect(
      isValidLinkPreview({
        ...base,
        type: "youtube",
        youtubeId: "dQw4w9WgXcQ"
      })
    ).toBe(true);
  });

  it("rejects non-object", () => {
    expect(isValidLinkPreview(null)).toBe(false);
    expect(isValidLinkPreview("https://example.com")).toBe(false);
    expect(isValidLinkPreview(42)).toBe(false);
  });

  it("rejects non-http url", () => {
    expect(isValidLinkPreview({ ...base, url: "javascript:alert(1)" })).toBe(
      false
    );
    expect(isValidLinkPreview({ ...base, url: "" })).toBe(false);
  });

  it("requires youtubeId when type is youtube", () => {
    expect(isValidLinkPreview({ ...base, type: "youtube" })).toBe(false);
    expect(
      isValidLinkPreview({ ...base, type: "website", youtubeId: "abc" })
    ).toBe(false);
  });

  it("rejects invalid youtube id", () => {
    expect(
      isValidLinkPreview({ ...base, type: "youtube", youtubeId: "short" })
    ).toBe(false);
    expect(
      isValidLinkPreview({
        ...base,
        type: "youtube",
        youtubeId: "with space!"
      })
    ).toBe(false);
  });

  it("rejects non-string fields", () => {
    expect(
      isValidLinkPreview({
        ...base,
        image: ["https://example.com/img.jpg"] as unknown as string
      })
    ).toBe(false);
    expect(
      isValidLinkPreview({ ...base, title: ["x"] as unknown as string })
    ).toBe(false);
    expect(
      isValidLinkPreview({ ...base, description: ["x"] as unknown as string })
    ).toBe(false);
    expect(
      isValidLinkPreview({ ...base, domain: ["x"] as unknown as string })
    ).toBe(false);
    expect(
      isValidLinkPreview({ ...base, youtubeId: ["x"] as unknown as string })
    ).toBe(false);
  });

  it("rejects non-http image", () => {
    expect(
      isValidLinkPreview({ ...base, image: "data:image/png;base64,abc" })
    ).toBe(false);
    expect(isValidLinkPreview({ ...base, image: "javascript:alert(1)" })).toBe(
      false
    );
  });

  it("accepts valid image", () => {
    expect(
      isValidLinkPreview({ ...base, image: "https://example.com/img.jpg" })
    ).toBe(true);
  });

  it("caps string lengths", () => {
    expect(isValidLinkPreview({ ...base, url: "x".repeat(2049) })).toBe(false);
    expect(isValidLinkPreview({ ...base, title: "x".repeat(501) })).toBe(false);
    expect(isValidLinkPreview({ ...base, description: "x".repeat(1001) })).toBe(
      false
    );
  });
});

describe("useInputLinkPreviews", () => {
  function setup(fetchConfig: () => void, url: string) {
    fetchConfig();
    const { result } = renderHook(() => useInputLinkPreviews(10));
    act(() => {
      result.current.updateText(url);
    });
    return result;
  }

  it("resets isLoading and clears error after a successful preview", async () => {
    const result = setup(() => {
      mockFetch.mockResolvedValue(successfulResponse("https://example.com/"));
    }, "see https://example.com/");
    await advance(11);
    expect(result.current.isLoading).toBe(false);
    expect(result.current.error).toBe(null);
    expect(result.current.linkPreviews.length).toBe(1);
    expect(result.current.hasActivePreviews).toBe(true);
  });

  it("aborts an in-flight request when the link is removed mid-request", async () => {
    const resolveFetch = pendingFetch();
    const { result } = renderHook(() => useInputLinkPreviews(10));
    await updateAndAdvance(result, "see https://example.com/");
    expect(result.current.isLoading).toBe(true);
    act(() => {
      result.current.updateText("just text");
    });
    await advance(11);
    expect(result.current.isLoading).toBe(false);
    act(() => {
      resolveFetch(successfulResponse("https://example.com/"));
    });
    await advance(11);
    expect(result.current.linkPreviews.length).toBe(0);
    expect(result.current.isLoading).toBe(false);
  });

  it("keeps the in-flight request when the same URL is re-typed while pending", async () => {
    const resolveFetch = pendingFetch();
    const { result } = renderHook(() => useInputLinkPreviews(10));
    act(() => {
      result.current.updateText("see https://example.com/");
    });
    await advance(11);
    expect(result.current.isLoading).toBe(true);
    expect(mockFetch).toHaveBeenCalledTimes(1);

    act(() => {
      result.current.updateText("check out https://example.com/ now");
    });
    await advance(11);
    expect(result.current.isLoading).toBe(true);
    expect(mockFetch).toHaveBeenCalledTimes(1);

    act(() => {
      resolveFetch(successfulResponse("https://example.com/"));
    });
    await advance(11);
    expectPreviewLoaded(result, "https://example.com/");
  });

  it("does not refetch a permanently rejected URL on every debounce", async () => {
    const result = setup(() => {
      mockFetch.mockResolvedValue(new Response(null, { status: 404 }));
    }, "see https://example.com/");
    await advance(11);
    expect(result.current.error).toBe("Failed to load link previews");
    const firstCallCount = mockFetch.mock.calls.length;
    act(() => {
      result.current.updateText("see https://example.com/ again");
    });
    await advance(11);
    expect(mockFetch.mock.calls.length).toBe(firstCallCount);
  });

  it("refetches a retryable failed URL when the same URL is re-edited", async () => {
    const result = setup(() => {
      mockFetch.mockResolvedValue(new Response(null, { status: 424 }));
    }, "see https://example.com/");
    await advance(11);
    expect(result.current.error).toBe("Failed to load link previews");
    const firstCallCount = mockFetch.mock.calls.length;
    act(() => {
      result.current.updateText("see https://example.com/ again");
    });
    await advance(11);
    expect(mockFetch.mock.calls.length).toBeGreaterThan(firstCallCount);
  });
});
