import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { bodyContainsSensitiveField } from "@/config/kakioki-test-config";

const hoisted = vi.hoisted(() => ({
  mockGetFriendSummary: vi.fn(),
  mockRequireAuth: vi.fn()
}));

vi.mock("@/lib", () => ({
  FriendRepository: vi.fn().mockImplementation(function () {
    return { getFriendSummary: hoisted.mockGetFriendSummary };
  })
}));

vi.mock("@/lib/server/auth/server-auth", () => ({
  requireAuth: hoisted.mockRequireAuth
}));

import { GET } from "./route";

const SECRET_AVATAR = "/api/media/asset/secret-avatar-summary";
const SECRET_EMAIL = "secret-email-summary@example.test";
const SECRET_PASSWORD_HASH = "secret-password-hash-summary";
const SECRET_SECRET_KEY = "secret-key-summary";
const SECRET_VERIFICATION_TOKEN = "secret-verification-token-summary";
const SECRET_FIELDS = [
  SECRET_EMAIL,
  SECRET_PASSWORD_HASH,
  SECRET_SECRET_KEY,
  SECRET_VERIFICATION_TOKEN
];

function entry(overrides: Record<string, unknown>) {
  return {
    user: {
      id: 2,
      user_id: "user2",
      username: "other",
      avatar_url: SECRET_AVATAR,
      bio: null,
      public_key: "pk",
      email: SECRET_EMAIL,
      password_hash: SECRET_PASSWORD_HASH,
      secret_key_encrypted: SECRET_SECRET_KEY,
      verification_token: SECRET_VERIFICATION_TOKEN
    },
    request: { id: 1, from_id: 1, to_id: 2, status: "accepted" },
    threadPublicId: "thread-1",
    threadInternalId: 5,
    blockedBySelf: false,
    blockedSelfAt: null,
    blockedByFriend: false,
    blockedFriendAt: null,
    ...overrides
  };
}

describe("GET /api/friend/summary avatar stripping", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    hoisted.mockRequireAuth.mockResolvedValue({ user: { id: 1 } });
  });

  it("strips avatar_url when the viewer is blocked by the friend", async () => {
    hoisted.mockGetFriendSummary.mockResolvedValue({
      friends: [entry({ blockedByFriend: true })],
      incoming: [],
      outgoing: []
    });

    const response = await GET(
      new NextRequest("http://localhost/api/friend/summary")
    );
    const body = await response.json();

    expect(body.friends[0].blockedByFriend).toBe(true);
    expect(body.friends[0].user.avatar_url).toBeNull();
    expect(JSON.stringify(body)).not.toContain(SECRET_AVATAR);
    expect(bodyContainsSensitiveField(body, SECRET_FIELDS)).toBe(false);
  });

  it("keeps avatar_url in the blocker's own view (blockedBySelf only)", async () => {
    hoisted.mockGetFriendSummary.mockResolvedValue({
      friends: [entry({ blockedBySelf: true })],
      incoming: [],
      outgoing: []
    });

    const response = await GET(
      new NextRequest("http://localhost/api/friend/summary")
    );
    const body = await response.json();

    expect(body.friends[0].user.avatar_url).toBe(SECRET_AVATAR);
    expect(bodyContainsSensitiveField(body, SECRET_FIELDS)).toBe(false);
  });

  it("strips avatar_url for a mutual block", async () => {
    hoisted.mockGetFriendSummary.mockResolvedValue({
      friends: [entry({ blockedBySelf: true, blockedByFriend: true })],
      incoming: [],
      outgoing: []
    });

    const response = await GET(
      new NextRequest("http://localhost/api/friend/summary")
    );
    const body = await response.json();

    expect(body.friends[0].user.avatar_url).toBeNull();
    expect(JSON.stringify(body)).not.toContain(SECRET_AVATAR);
    expect(bodyContainsSensitiveField(body, SECRET_FIELDS)).toBe(false);
  });
});
