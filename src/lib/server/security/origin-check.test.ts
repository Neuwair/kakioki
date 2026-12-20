import { describe, expect, it, vi } from "vitest";
import { checkOrigin } from "./origin-check";

function createRequest(
  method: string,
  headers: Record<string, string> = {}
): Request {
  return new Request("http://localhost/api/test", {
    method,
    headers
  });
}

describe("checkOrigin", () => {
  it("returns null for GET requests", () => {
    const req = createRequest("GET", { origin: "http://evil.com" });
    expect(checkOrigin(req)).toBeNull();
  });

  it("returns null for HEAD requests", () => {
    const req = createRequest("HEAD", { origin: "http://evil.com" });
    expect(checkOrigin(req)).toBeNull();
  });

  it("returns null when no Origin header", () => {
    const req = createRequest("POST");
    expect(checkOrigin(req)).toBeNull();
  });

  it("returns null when Origin matches host", () => {
    const req = createRequest("POST", {
      origin: "http://localhost:3000",
      host: "localhost:3000"
    });
    expect(checkOrigin(req)).toBeNull();
  });

  it("returns 403 when Origin mismatches host", () => {
    const req = createRequest("POST", {
      origin: "http://evil.com",
      host: "localhost:3000"
    });
    const response = checkOrigin(req);
    expect(response).not.toBeNull();
    expect(response!.status).toBe(403);
  });

  it("returns 400 for malformed Origin header", () => {
    const req = createRequest("POST", {
      origin: "not-a-url",
      host: "localhost:3000"
    });
    const response = checkOrigin(req);
    expect(response).not.toBeNull();
    expect(response!.status).toBe(400);
  });

  it("prefers x-forwarded-host over host", () => {
    const req = createRequest("POST", {
      origin: "http://example.com",
      host: "localhost:3000",
      "x-forwarded-host": "example.com"
    });
    expect(checkOrigin(req)).toBeNull();
  });

  it("returns 403 when Origin mismatches x-forwarded-host", () => {
    const req = createRequest("POST", {
      origin: "http://evil.com",
      host: "localhost:3000",
      "x-forwarded-host": "example.com"
    });
    const response = checkOrigin(req);
    expect(response).not.toBeNull();
    expect(response!.status).toBe(403);
  });
});
