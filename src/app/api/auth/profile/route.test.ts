import { NextRequest } from "next/server";
import { KAKIOKI_TEST_CONFIG } from "@/config/kakioki-test-config";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PUT } from "./route";

vi.mock("@/lib", () => ({
  UserRepository: vi.fn(),
  FriendRepository: vi.fn()
}));

vi.mock("@/lib/server/auth/server-auth", () => ({
  requireAuth: vi.fn(),
  requireAuthenticatedUser: vi.fn()
}));

vi.mock("@/lib/server/repositories/repo-auth-session", () => ({
  AuthSessionRepository: vi.fn()
}));

vi.mock("@/lib/server/security/config/config-argon", () => ({
  verifyPassword: vi.fn(),
  hashPassword: vi.fn()
}));

vi.mock("@/lib/server/realtime/ably-server", () => ({
  publishFriendProfileUpdated: vi.fn()
}));

import { FriendRepository, UserRepository } from "@/lib";
import { requireAuth } from "@/lib/server/auth/server-auth";
import { AuthSessionRepository } from "@/lib/server/repositories/repo-auth-session";
import {
  verifyPassword,
  hashPassword
} from "@/lib/server/security/config/config-argon";

const mockUserRepository = {
  findById: vi.fn(),
  updateCredentialsIfCurrentHash: vi.fn(),
  update: vi.fn()
};
const mockFriendRepository = {
  getFriendSummary: vi.fn()
};
const mockAuthSessionRepository = {
  revokeAllExcept: vi.fn()
};

vi.mocked(UserRepository).mockImplementation(function () {
  return mockUserRepository;
});
vi.mocked(FriendRepository).mockImplementation(function () {
  return mockFriendRepository;
});
vi.mocked(AuthSessionRepository).mockImplementation(function () {
  return mockAuthSessionRepository;
});

describe("profile updates", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects unauthenticated profile changes before accessing user data", async () => {
    vi.mocked(requireAuth).mockResolvedValue(
      new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { "Content-Type": "application/json" }
      })
    );

    const request = new NextRequest("http://localhost/api/auth/profile", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: "1", username: "attacker" })
    });

    const response = await PUT(request);

    expect(response.status).toBe(401);
  });

  it.each([
    ["malformed JSON", "{not json"],
    ["non-object JSON", "[1,2,3]"]
  ])("returns 400 for %s after authentication", async (_name, body) => {
    vi.mocked(requireAuth).mockResolvedValue({
      user: {
        id: 1,
        userId: "test-user-id",
        sessionId: "session-123"
      }
    });

    const request = new NextRequest("http://localhost/api/auth/profile", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body
    });

    const response = await PUT(request);

    expect(response.status).toBe(400);
    const data = await response.json();
    expect(data).toEqual({ error: "Invalid request body" });
  });

  it("returns 409 when conditional credential update fails (stale hash)", async () => {
    vi.mocked(requireAuth).mockResolvedValue({
      user: {
        id: 1,
        userId: "test-user-id",
        sessionId: "session-123"
      }
    });
    vi.mocked(verifyPassword).mockResolvedValue(true);
    vi.mocked(hashPassword).mockResolvedValue("new-hash");
    mockUserRepository.findById.mockResolvedValue({
      id: 1,
      user_id: "test-user-id",
      email: "test@example.com",
      username: "testuser",
      password_hash: "old-hash",
      auth_salt: "salt",
      public_key: "pk",
      secret_key_encrypted: "ske"
    });
    mockUserRepository.updateCredentialsIfCurrentHash.mockResolvedValue(false);
    mockAuthSessionRepository.revokeAllExcept.mockResolvedValue(undefined);

    const request = new NextRequest("http://localhost/api/auth/profile", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        currentAuthKey: KAKIOKI_TEST_CONFIG.AUTH_TEST_VALUES.authKey,
        newAuthKey: KAKIOKI_TEST_CONFIG.AUTH_TEST_VALUES.authKey,
        newSalt: KAKIOKI_TEST_CONFIG.AUTH_TEST_VALUES.salt,
        newSecretKeyEncrypted:
          KAKIOKI_TEST_CONFIG.AUTH_TEST_VALUES.secretKeyEncrypted
      })
    });

    const response = await PUT(request);

    expect(response.status).toBe(409);
    const data = await response.json();
    expect(data).toEqual({
      error: "Credentials changed. Please sign in again."
    });
    expect(
      mockUserRepository.updateCredentialsIfCurrentHash
    ).toHaveBeenCalledWith(
      1,
      "old-hash",
      "new-hash",
      KAKIOKI_TEST_CONFIG.AUTH_TEST_VALUES.salt,
      KAKIOKI_TEST_CONFIG.AUTH_TEST_VALUES.secretKeyEncrypted
    );
  });
});
