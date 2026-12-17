import { KAKIOKI_TEST_CONFIG } from "@/config/kakioki-test-config";
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "./route";

vi.mock("@/lib/server/auth/server-auth", () => ({
  requireAuth: vi.fn()
}));

vi.mock("@/lib/server/auth/session-cookie", () => ({
  clearAuthCookie: vi.fn()
}));

vi.mock("@/lib/server/repositories/repo-auth-session", () => ({
  AuthSessionRepository: vi.fn()
}));

import { requireAuth } from "@/lib/server/auth/server-auth";
import { clearAuthCookie } from "@/lib/server/auth/session-cookie";
import { AuthSessionRepository } from "@/lib/server/repositories/repo-auth-session";

const VALUES = KAKIOKI_TEST_CONFIG.AUTH_TEST_VALUES;

const mockAuthSessionRepository = {
  revoke: vi.fn()
};

vi.mocked(AuthSessionRepository).mockImplementation(function () {
  return mockAuthSessionRepository;
});

function makeRequest() {
  return new NextRequest(
    `http://localhost${KAKIOKI_TEST_CONFIG.AUTH_SECURITY_ROUTES.logout}`,
    { method: "POST" }
  );
}

function authFailureResponse(status: number) {
  return new Response(JSON.stringify({ error: "Internal server error" }), {
    status,
    headers: { "Content-Type": "application/json" }
  });
}

describe("POST /api/auth/logout", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuthSessionRepository.revoke.mockResolvedValue(undefined);
  });

  it("passes a 500 auth failure through without clearing the cookie or revoking", async () => {
    vi.mocked(requireAuth).mockResolvedValue(authFailureResponse(500));
    const response = await POST(makeRequest());
    expect(response.status).toBe(500);
    expect(mockAuthSessionRepository.revoke).not.toHaveBeenCalled();
    expect(clearAuthCookie).not.toHaveBeenCalled();
  });

  it("returns 401 and clears the cookie for other auth failures", async () => {
    vi.mocked(requireAuth).mockResolvedValue(authFailureResponse(401));
    const response = await POST(makeRequest());
    expect(response.status).toBe(401);
    expect(mockAuthSessionRepository.revoke).not.toHaveBeenCalled();
    expect(clearAuthCookie).toHaveBeenCalledWith(expect.anything());
  });

  it("revokes the current session and clears the cookie on success", async () => {
    vi.mocked(requireAuth).mockResolvedValue({
      user: { id: 7, userId: VALUES.userId, sessionId: VALUES.sessionId }
    });
    const response = await POST(makeRequest());
    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data).toEqual({ success: true });
    expect(mockAuthSessionRepository.revoke).toHaveBeenCalledWith(
      VALUES.sessionId,
      7
    );
    expect(clearAuthCookie).toHaveBeenCalledWith(expect.anything());
  });

  it("returns 500 and clears the cookie when revoking fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(requireAuth).mockResolvedValue({
      user: { id: 7, userId: VALUES.userId, sessionId: VALUES.sessionId }
    });
    mockAuthSessionRepository.revoke.mockRejectedValue(new Error("db down"));
    const response = await POST(makeRequest());
    expect(response.status).toBe(500);
    const data = await response.json();
    expect(data).toEqual({ error: "Unable to end session" });
    expect(clearAuthCookie).toHaveBeenCalledWith(expect.anything());
  });
});
