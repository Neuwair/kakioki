import { KAKIOKI_TEST_CONFIG } from "@/config/kakioki-test-config";
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "./route";

vi.mock("@/lib", () => ({
  UserRepository: vi.fn()
}));

vi.mock("@/lib/server/auth/server-auth", () => ({
  requireAuth: vi.fn()
}));

vi.mock("@/lib/server/repositories/repo-auth-session", () => ({
  AuthSessionRepository: vi.fn()
}));

vi.mock("@/lib/server/security/config/config-argon", () => ({
  hashPassword: vi.fn()
}));

import { UserRepository } from "@/lib";
import { requireAuth } from "@/lib/server/auth/server-auth";
import { AuthSessionRepository } from "@/lib/server/repositories/repo-auth-session";
import { hashPassword } from "@/lib/server/security/config/config-argon";

const VALUES = KAKIOKI_TEST_CONFIG.AUTH_TEST_VALUES;

const mockUserRepository = {
  findById: vi.fn(),
  migrateLegacyCredentials: vi.fn()
};

const mockAuthSessionRepository = {
  revokeAllExcept: vi.fn()
};

vi.mocked(UserRepository).mockImplementation(function () {
  return mockUserRepository;
});
vi.mocked(AuthSessionRepository).mockImplementation(function () {
  return mockAuthSessionRepository;
});

function makeRequest(payload: unknown) {
  return new NextRequest(
    `http://localhost${KAKIOKI_TEST_CONFIG.AUTH_SECURITY_ROUTES.migrate}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: typeof payload === "string" ? payload : JSON.stringify(payload)
    }
  );
}

function validPayload(overrides: Record<string, unknown> = {}) {
  return {
    authKey: VALUES.authKey,
    salt: VALUES.salt,
    publicKey: VALUES.publicKey,
    secretKeyEncrypted: VALUES.secretKeyEncrypted,
    ...overrides
  };
}

describe("POST /api/auth/migrate", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(requireAuth).mockResolvedValue({
      user: { id: 7, userId: VALUES.userId, sessionId: VALUES.sessionId }
    });
    mockUserRepository.findById.mockResolvedValue({
      id: 7,
      user_id: VALUES.userId,
      email: VALUES.email,
      username: VALUES.username,
      password_hash: VALUES.passwordHash,
      auth_salt: null,
      public_key: null,
      secret_key_encrypted: VALUES.secretKeyEncrypted
    });
    mockUserRepository.migrateLegacyCredentials.mockResolvedValue(true);
    vi.mocked(hashPassword).mockResolvedValue(VALUES.passwordHash);
    mockAuthSessionRepository.revokeAllExcept.mockResolvedValue(undefined);
  });

  it("returns 400 for malformed JSON", async () => {
    const response = await POST(makeRequest("{not json"));
    expect(response.status).toBe(400);
    const data = await response.json();
    expect(data).toEqual({ error: "Invalid request body" });
    expect(mockUserRepository.migrateLegacyCredentials).not.toHaveBeenCalled();
  });

  it("returns 400 for non-object JSON", async () => {
    const response = await POST(makeRequest("[1,2,3]"));
    expect(response.status).toBe(400);
    expect(mockUserRepository.migrateLegacyCredentials).not.toHaveBeenCalled();
  });

  it.each([
    ["short authKey", { authKey: "short" }],
    ["short salt", { salt: "short" }],
    ["invalid public key", { publicKey: "short" }],
    ["malformed secret key", { secretKeyEncrypted: "v2:bad" }]
  ])("returns 400 for %s", async (_name, overrides) => {
    const response = await POST(makeRequest(validPayload(overrides)));
    expect(response.status).toBe(400);
    expect(mockUserRepository.migrateLegacyCredentials).not.toHaveBeenCalled();
  });

  it("migrates legacy credentials and revokes other sessions", async () => {
    const response = await POST(makeRequest(validPayload()));
    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data).toEqual({ success: true, migrated: true });
    expect(mockUserRepository.migrateLegacyCredentials).toHaveBeenCalledWith(
      7,
      VALUES.passwordHash,
      VALUES.salt,
      VALUES.publicKey,
      VALUES.secretKeyEncrypted
    );
    expect(mockAuthSessionRepository.revokeAllExcept).toHaveBeenCalledWith(
      VALUES.sessionId,
      7
    );
  });

  it("reports migrated:false without revoking when already migrated", async () => {
    mockUserRepository.migrateLegacyCredentials.mockResolvedValue(false);
    const response = await POST(makeRequest(validPayload()));
    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data).toEqual({ success: true, migrated: false });
    expect(mockAuthSessionRepository.revokeAllExcept).not.toHaveBeenCalled();
  });
});
