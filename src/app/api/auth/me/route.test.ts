import { KAKIOKI_CONFIG } from "@/config/kakioki-config";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "./route";

vi.mock("@/lib/server/auth/server-auth", async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>;
  return {
    ...actual,
    requireAuth: vi.fn(),
    requireAuthenticatedUser: vi.fn()
  };
});

vi.mock("@/lib/server/auth/session-cookie", () => ({
  clearAuthCookie: vi.fn(),
  AUTH_COOKIE_NAME: KAKIOKI_CONFIG.auth.cookieName
}));

vi.mock("@/lib/server/security/token/token-logic", async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>;
  return {
    ...actual,
    getBearerToken: vi.fn()
  };
});

const mockFindById = vi.fn();
const mockIsActive = vi.fn();

vi.mock("@/lib", () => ({
  UserRepository: vi.fn().mockImplementation(function () {
    return { findById: mockFindById };
  })
}));

vi.mock("@/lib/server/repositories/repo-auth-session", () => ({
  AuthSessionRepository: vi.fn().mockImplementation(function () {
    return { isActive: mockIsActive };
  })
}));

import { clearAuthCookie } from "@/lib/server/auth/session-cookie";
import { getBearerToken } from "@/lib/server/security/token/token-logic";

function makeRequest(token?: string | null) {
  const headers: Record<string, string> = {
    "Content-Type": "application/json"
  };
  if (token !== undefined && token !== null) {
    headers.Authorization = `Bearer ${token}`;
  }
  return new NextRequest("http://localhost/api/auth/me", {
    method: "POST",
    headers
  });
}

describe("/api/auth/me", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFindById.mockReset();
    mockIsActive.mockReset();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("returns 500 when authenticateRequest throws (DB error)", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const error = new Error("Database connection failed");
    vi.mocked(getBearerToken).mockReturnValue("valid-token");
    const verifyTokenSpy = vi.spyOn(
      await import("@/lib/server/security/token/token-logic"),
      "verifyToken"
    );
    verifyTokenSpy.mockReturnValue({
      id: 1,
      userId: "test-user-id",
      sessionId: "session-123"
    });
    mockFindById.mockRejectedValue(error);
    mockIsActive.mockResolvedValue(true);

    const response = await POST(makeRequest("valid-token"));

    expect(response.status).toBe(500);
    const data = await response.json();
    expect(data).toEqual({ error: "Internal server error" });
    expect(clearAuthCookie).not.toHaveBeenCalled();
  });

  it.each([
    {
      name: "malformed token via real authenticateRequest",
      token: "garbage-token",
      verifyTokenResult: undefined,
      cookieCleared: true
    },
    {
      name: "missing token",
      token: null,
      verifyTokenResult: undefined,
      cookieCleared: false
    },
    {
      name: "expired token",
      token: "expired-token",
      verifyTokenResult: null,
      cookieCleared: true
    }
  ])(
    "returns 200 { user: null } for $name",
    async ({ token, verifyTokenResult, cookieCleared }) => {
      vi.mocked(getBearerToken).mockReturnValue(token);

      let verifyTokenSpy: ReturnType<typeof vi.spyOn> | undefined;
      if (verifyTokenResult !== undefined) {
        verifyTokenSpy = vi.spyOn(
          await import("@/lib/server/security/token/token-logic"),
          "verifyToken"
        );
        verifyTokenSpy.mockReturnValue(verifyTokenResult);
      }

      const response = await POST(makeRequest(token));

      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data).toEqual({ success: true, user: null });
      if (cookieCleared) {
        expect(clearAuthCookie).toHaveBeenCalled();
      } else {
        expect(clearAuthCookie).not.toHaveBeenCalled();
      }
    }
  );
});
