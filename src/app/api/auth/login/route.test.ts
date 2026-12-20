import { KAKIOKI_CONFIG } from "@/config/kakioki-config";
import { KAKIOKI_TEST_CONFIG } from "@/config/kakioki-test-config";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "./route";

vi.mock("@/lib", () => ({
  UserRepository: vi.fn()
}));

vi.mock("@/lib/server/security/token/token-logic", () => ({
  ensureJwtSecretForProduction: vi.fn(),
  ensureFakeSaltSecretForProduction: vi.fn()
}));

vi.mock("@/lib/server/security/config/config-argon", () => ({
  verifyPassword: vi.fn(),
  getDummyPasswordHash: vi.fn()
}));

vi.mock("@/lib/server/auth/session-cookie", () => ({
  setAuthCookie: vi.fn()
}));

vi.mock("@/lib/server/auth/session-issuance", () => ({
  createAuthSession: vi.fn()
}));

import { UserRepository } from "@/lib";
import { setAuthCookie } from "@/lib/server/auth/session-cookie";
import { createAuthSession } from "@/lib/server/auth/session-issuance";
import {
  getDummyPasswordHash,
  verifyPassword
} from "@/lib/server/security/config/config-argon";

const VALUES = KAKIOKI_TEST_CONFIG.AUTH_TEST_VALUES;
const DUMMY_HASH = "dummy-hash";

const mockUserRepository = {
  findByEmail: vi.fn()
};

const v2User = {
  id: 7,
  user_id: VALUES.userId,
  email: VALUES.email,
  username: VALUES.username,
  password_hash: VALUES.passwordHash,
  auth_salt: VALUES.salt,
  avatar_url: null,
  bio: null,
  public_key: VALUES.publicKey,
  secret_key_encrypted: VALUES.secretKeyEncrypted
};

const legacyUser = {
  ...v2User,
  auth_salt: null
};

function makeRequest(payload: unknown) {
  return new Request(
    `http://localhost${KAKIOKI_TEST_CONFIG.AUTH_SECURITY_ROUTES.login}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: typeof payload === "string" ? payload : JSON.stringify(payload)
    }
  );
}

vi.mocked(UserRepository).mockImplementation(function () {
  return mockUserRepository;
});

describe("POST /api/auth/login", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getDummyPasswordHash).mockResolvedValue(DUMMY_HASH);
    vi.mocked(verifyPassword).mockResolvedValue(false);
    vi.mocked(createAuthSession).mockResolvedValue(VALUES.token);
    mockUserRepository.findByEmail.mockResolvedValue(null);
  });

  it("returns 400 for malformed JSON", async () => {
    const response = await POST(makeRequest("{not json"));
    expect(response.status).toBe(400);
    expect(createAuthSession).not.toHaveBeenCalled();
  });

  it("returns 400 for non-object JSON", async () => {
    const response = await POST(makeRequest("42"));
    expect(response.status).toBe(400);
    expect(createAuthSession).not.toHaveBeenCalled();
  });

  it("returns 400 when both authKey and password are sent", async () => {
    const response = await POST(
      makeRequest({
        email: VALUES.email,
        authKey: VALUES.authKey,
        password: VALUES.password
      })
    );
    expect(response.status).toBe(400);
    expect(createAuthSession).not.toHaveBeenCalled();
  });

  it.each([
    ["numeric authKey", { email: VALUES.email, authKey: 123 }],
    ["numeric password", { email: VALUES.email, password: 123 }],
    ["no credentials", { email: VALUES.email }],
    ["missing email", { authKey: VALUES.authKey }]
  ])("returns 400 for %s", async (_name, payload) => {
    const response = await POST(makeRequest(payload));
    expect(response.status).toBe(400);
    expect(createAuthSession).not.toHaveBeenCalled();
  });

  it("returns the generic 401 and dummy-verifies when the user is missing", async () => {
    const response = await POST(
      makeRequest({ email: VALUES.email, authKey: VALUES.authKey })
    );
    expect(response.status).toBe(401);
    const data = await response.json();
    expect(data).toEqual({ error: "Invalid email or credentials" });
    expect(getDummyPasswordHash).toHaveBeenCalled();
    expect(verifyPassword).toHaveBeenCalledWith(VALUES.authKey, DUMMY_HASH);
    expect(createAuthSession).not.toHaveBeenCalled();
  });

  it("returns the generic 401 and verifies against the real hash for a wrong authKey", async () => {
    mockUserRepository.findByEmail.mockResolvedValue(v2User);
    const response = await POST(
      makeRequest({ email: VALUES.email, authKey: VALUES.authKey })
    );
    expect(response.status).toBe(401);
    expect(verifyPassword).toHaveBeenCalledWith(
      VALUES.authKey,
      VALUES.passwordHash
    );
    expect(getDummyPasswordHash).not.toHaveBeenCalled();
  });

  it("returns the generic 401 and dummy-verifies for a wrong-length authKey", async () => {
    mockUserRepository.findByEmail.mockResolvedValue(v2User);
    const response = await POST(
      makeRequest({ email: VALUES.email, authKey: "short" })
    );
    expect(response.status).toBe(401);
    expect(verifyPassword).toHaveBeenCalledWith("short", DUMMY_HASH);
  });

  it("returns the generic 401 and dummy-verifies authKey against a legacy account", async () => {
    mockUserRepository.findByEmail.mockResolvedValue(legacyUser);
    const response = await POST(
      makeRequest({ email: VALUES.email, authKey: VALUES.authKey })
    );
    expect(response.status).toBe(401);
    expect(verifyPassword).toHaveBeenCalledWith(VALUES.authKey, DUMMY_HASH);
  });

  it("returns the generic 401 and dummy-verifies password against a v2 account", async () => {
    mockUserRepository.findByEmail.mockResolvedValue(v2User);
    const response = await POST(
      makeRequest({ email: VALUES.email, password: VALUES.password })
    );
    expect(response.status).toBe(401);
    expect(verifyPassword).toHaveBeenCalledWith(VALUES.password, DUMMY_HASH);
  });

  it("returns the generic 401 and dummy-verifies an oversize legacy password", async () => {
    mockUserRepository.findByEmail.mockResolvedValue(legacyUser);
    const oversize = "p".repeat(
      KAKIOKI_CONFIG.account.maxLegacyPasswordLength + 1
    );
    const response = await POST(
      makeRequest({ email: VALUES.email, password: oversize })
    );
    expect(response.status).toBe(401);
    expect(verifyPassword).toHaveBeenCalledWith(oversize, DUMMY_HASH);
  });

  it("logs in a v2 account with a valid authKey", async () => {
    mockUserRepository.findByEmail.mockResolvedValue(v2User);
    vi.mocked(verifyPassword).mockResolvedValue(true);
    const response = await POST(
      makeRequest({ email: VALUES.email, authKey: VALUES.authKey })
    );
    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.success).toBe(true);
    expect(data.user.email).toBe(VALUES.email);
    expect(data.token).toBeUndefined();
    expect(createAuthSession).toHaveBeenCalledWith({
      id: v2User.id,
      userId: v2User.user_id
    });
    expect(setAuthCookie).toHaveBeenCalledWith(expect.anything(), VALUES.token);
  });

  it("logs in a legacy account with a valid password", async () => {
    mockUserRepository.findByEmail.mockResolvedValue(legacyUser);
    vi.mocked(verifyPassword).mockResolvedValue(true);
    const response = await POST(
      makeRequest({ email: VALUES.email, password: VALUES.password })
    );
    expect(response.status).toBe(200);
    expect(verifyPassword).toHaveBeenCalledWith(
      VALUES.password,
      VALUES.passwordHash
    );
  });

  it("returns 403 for mismatched Origin without touching repository", async () => {
    const response = await POST(
      new Request("http://localhost/api/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "http://evil.com",
          Host: "localhost:3000"
        },
        body: JSON.stringify({ email: VALUES.email, password: VALUES.password })
      })
    );
    expect(response.status).toBe(403);
    expect(mockUserRepository.findByEmail).not.toHaveBeenCalled();
  });
});
