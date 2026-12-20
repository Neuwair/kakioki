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
  hashPassword: vi.fn()
}));

vi.mock("@/lib/server/auth/session-cookie", () => ({
  setAuthCookie: vi.fn()
}));

vi.mock("@/lib/server/auth/session-issuance", () => ({
  createAuthSession: vi.fn()
}));

vi.mock("@/lib/server/security/logic/timer-delete-account", () => ({
  scheduleAccountDeletion: vi.fn()
}));

vi.mock("@/lib/server/database/db-initialize", () => ({
  generateUserId: vi.fn(),
  sql: vi.fn(),
  DatabaseError: class DatabaseError extends Error {
    constructor(
      message: string,
      public originalError?: Error
    ) {
      super(message);
      this.name = "DatabaseError";
    }
  }
}));

import { UserRepository } from "@/lib";
import {
  DatabaseError,
  generateUserId
} from "@/lib/server/database/db-initialize";
import { setAuthCookie } from "@/lib/server/auth/session-cookie";
import { createAuthSession } from "@/lib/server/auth/session-issuance";
import { scheduleAccountDeletion } from "@/lib/server/security/logic/timer-delete-account";
import { hashPassword } from "@/lib/server/security/config/config-argon";

const VALUES = KAKIOKI_TEST_CONFIG.AUTH_TEST_VALUES;

const mockUserRepository = {
  findByEmail: vi.fn(),
  create: vi.fn(),
  deleteById: vi.fn()
};

const dbUser = {
  id: 7,
  user_id: VALUES.userId,
  email: VALUES.email,
  username: VALUES.username,
  password_hash: VALUES.passwordHash,
  auth_salt: VALUES.salt,
  avatar_url: null,
  bio: null,
  public_key: "db-public-key",
  secret_key_encrypted: VALUES.secretKeyEncrypted
};

function validPayload(overrides: Record<string, unknown> = {}) {
  return {
    email: VALUES.email,
    username: VALUES.username,
    salt: VALUES.salt,
    authKey: VALUES.authKey,
    publicKey: VALUES.publicKey,
    secretKeyEncrypted: VALUES.secretKeyEncrypted,
    ...overrides
  };
}

function makeRequest(payload: unknown) {
  return new Request(
    `http://localhost${KAKIOKI_TEST_CONFIG.AUTH_SECURITY_ROUTES.register}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: typeof payload === "string" ? payload : JSON.stringify(payload)
    }
  );
}

function uniqueViolation(constraintName: string) {
  return Object.assign(new Error("duplicate key value"), {
    code: "23505",
    constraint: constraintName
  });
}

function databaseUniqueError(constraintName: string, detail: string) {
  return new DatabaseError(
    "Failed to create DbUser",
    Object.assign(new Error("duplicate key value violates unique constraint"), {
      code: "23505",
      constraint: constraintName,
      detail
    }) as Error
  );
}

vi.mocked(UserRepository).mockImplementation(function () {
  return mockUserRepository;
});

describe("POST /api/auth/register", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, "error").mockImplementation(() => {});
    mockUserRepository.findByEmail.mockResolvedValue(null);
    mockUserRepository.create.mockResolvedValue(dbUser);
    mockUserRepository.deleteById.mockResolvedValue(true);
    vi.mocked(hashPassword).mockResolvedValue(VALUES.passwordHash);
    vi.mocked(generateUserId).mockReturnValue(VALUES.userId);
    vi.mocked(scheduleAccountDeletion).mockResolvedValue(undefined);
    vi.mocked(createAuthSession).mockResolvedValue(VALUES.token);
  });

  it("returns 400 for malformed JSON", async () => {
    const response = await POST(makeRequest("{not json"));
    expect(response.status).toBe(400);
    expect(mockUserRepository.create).not.toHaveBeenCalled();
  });

  it("returns 400 for non-object JSON", async () => {
    const response = await POST(makeRequest("[1,2,3]"));
    expect(response.status).toBe(400);
    expect(mockUserRepository.create).not.toHaveBeenCalled();
  });

  it.each([
    ["numeric username", { username: 123 }],
    ["blank username", { username: "   " }],
    ["numeric authKey", { authKey: 123 }],
    ["short authKey", { authKey: "short" }],
    ["oversize authKey", { authKey: "A".repeat(44) }],
    ["short salt", { salt: "short" }],
    ["oversize salt", { salt: "A".repeat(23) }],
    ["oversize username", { username: "a".repeat(11) }],
    ["invalid email", { email: "not-an-email" }]
  ])("returns 400 for %s", async (_name, overrides) => {
    const response = await POST(makeRequest(validPayload(overrides)));
    expect(response.status).toBe(400);
    expect(mockUserRepository.create).not.toHaveBeenCalled();
  });

  it("trims the username before storing it", async () => {
    const response = await POST(
      makeRequest(validPayload({ username: `  ${VALUES.username}  ` }))
    );
    expect(response.status).toBe(201);
    expect(mockUserRepository.create).toHaveBeenCalledWith(
      expect.objectContaining({ username: VALUES.username })
    );
  });

  it("returns 400 when the email is already registered", async () => {
    mockUserRepository.findByEmail.mockResolvedValue(dbUser);
    const response = await POST(makeRequest(validPayload()));
    expect(response.status).toBe(400);
    expect(mockUserRepository.create).not.toHaveBeenCalled();
  });

  it("returns 400 when create hits the email unique constraint", async () => {
    mockUserRepository.create.mockRejectedValue(
      uniqueViolation("users_email_key")
    );
    const response = await POST(makeRequest(validPayload()));
    expect(response.status).toBe(400);
    const data = await response.json();
    expect(data.error).toBe("You are not allowed to use this email address.");
  });

  it("retries with a new user_id when create hits the user_id constraint", async () => {
    mockUserRepository.create
      .mockRejectedValueOnce(uniqueViolation("users_user_id_key"))
      .mockResolvedValueOnce(dbUser);
    const response = await POST(makeRequest(validPayload()));
    expect(response.status).toBe(201);
    expect(mockUserRepository.create).toHaveBeenCalledTimes(2);
  });

  it("returns 400 for a DatabaseError wrapping the email constraint", async () => {
    mockUserRepository.create.mockRejectedValue(
      databaseUniqueError(
        "users_email_key",
        `Key (email)=(${VALUES.email}) already exists.`
      )
    );
    const response = await POST(makeRequest(validPayload()));
    expect(response.status).toBe(400);
    const data = await response.json();
    expect(data.error).toBe("You are not allowed to use this email address.");
    expect(mockUserRepository.create).toHaveBeenCalledTimes(1);
  });

  it("retries for a DatabaseError wrapping the user_id constraint", async () => {
    mockUserRepository.create
      .mockRejectedValueOnce(
        databaseUniqueError(
          "users_user_id_key",
          `Key (user_id)=(${VALUES.userId}) already exists.`
        )
      )
      .mockResolvedValueOnce(dbUser);
    const response = await POST(makeRequest(validPayload()));
    expect(response.status).toBe(201);
    expect(mockUserRepository.create).toHaveBeenCalledTimes(2);
  });

  it("classifies by constraint name when the email contains user_id", async () => {
    const emailWithUserId = "user_id@example.test";
    mockUserRepository.create.mockRejectedValue(
      databaseUniqueError(
        "users_email_key",
        `Key (email)=(${emailWithUserId}) already exists.`
      )
    );
    const response = await POST(
      makeRequest(validPayload({ email: emailWithUserId }))
    );
    expect(response.status).toBe(400);
    const data = await response.json();
    expect(data.error).toBe("You are not allowed to use this email address.");
    expect(mockUserRepository.create).toHaveBeenCalledTimes(1);
  });

  it("classifies by detail when constraint is missing and email contains user_id", async () => {
    const emailWithUserId = "user_id@example.test";
    mockUserRepository.create.mockRejectedValue(
      Object.assign(
        new Error("duplicate key value violates unique constraint"),
        {
          code: "23505",
          detail: `Key (email)=(${emailWithUserId}) already exists.`
        }
      )
    );
    const response = await POST(
      makeRequest(validPayload({ email: emailWithUserId }))
    );
    expect(response.status).toBe(400);
    const data = await response.json();
    expect(data.error).toBe("You are not allowed to use this email address.");
    expect(mockUserRepository.create).toHaveBeenCalledTimes(1);
  });

  it("rolls the user back when session creation fails", async () => {
    vi.mocked(createAuthSession).mockRejectedValue(new Error("db down"));
    const response = await POST(makeRequest(validPayload()));
    expect(response.status).toBe(500);
    expect(mockUserRepository.deleteById).toHaveBeenCalledWith(dbUser.id);
    expect(setAuthCookie).not.toHaveBeenCalled();
  });

  it("rolls the user back when scheduling account deletion fails", async () => {
    vi.mocked(scheduleAccountDeletion).mockRejectedValue(
      new Error("queue down")
    );
    const response = await POST(makeRequest(validPayload()));
    expect(response.status).toBe(500);
    expect(mockUserRepository.deleteById).toHaveBeenCalledWith(dbUser.id);
    expect(createAuthSession).not.toHaveBeenCalled();
  });

  it("returns 201 with the stored user row and sets the auth cookie", async () => {
    const response = await POST(makeRequest(validPayload()));
    expect(response.status).toBe(201);
    const data = await response.json();
    expect(data.success).toBe(true);
    expect(data.user.publicKey).toBe(dbUser.public_key);
    expect(data.user.secretKeyEncrypted).toBe(dbUser.secret_key_encrypted);
    expect(data.user.keyVersion).toBe(2);
    expect(scheduleAccountDeletion).toHaveBeenCalledWith(dbUser);
    expect(createAuthSession).toHaveBeenCalledWith({
      id: dbUser.id,
      userId: dbUser.user_id
    });
    expect(setAuthCookie).toHaveBeenCalledWith(expect.anything(), VALUES.token);
  });

  it("returns 403 for mismatched Origin without touching repository", async () => {
    const response = await POST(
      new Request("http://localhost/api/auth/register", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "http://evil.com",
          Host: "localhost:3000"
        },
        body: JSON.stringify(validPayload())
      })
    );
    expect(response.status).toBe(403);
    expect(mockUserRepository.create).not.toHaveBeenCalled();
  });
});
