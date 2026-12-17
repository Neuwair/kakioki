import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { bodyContainsSensitiveField } from "@/config/kakioki-test-config";

const hoisted = vi.hoisted(() => ({
  mockHasAcceptedFriendship: vi.fn(),
  mockFindById: vi.fn(),
  mockGetBlockStatus: vi.fn(),
  mockRequireAuth: vi.fn()
}));

vi.mock("@/lib", () => ({
  FriendRepository: vi.fn().mockImplementation(function () {
    return { hasAcceptedFriendship: hoisted.mockHasAcceptedFriendship };
  }),
  MessageRepository: vi.fn().mockImplementation(function () {
    return { getBlockStatus: hoisted.mockGetBlockStatus };
  }),
  UserRepository: vi.fn().mockImplementation(function () {
    return { findById: hoisted.mockFindById };
  })
}));

vi.mock("@/lib/server/auth/server-auth", () => ({
  requireAuth: hoisted.mockRequireAuth
}));

import { GET } from "./route";

const SECRET_AVATAR = "/api/media/asset/secret-avatar-profile";
const SECRET_EMAIL = "secret-email-profile@example.test";
const SECRET_PASSWORD_HASH = "secret-password-hash-profile";
const SECRET_SECRET_KEY = "secret-key-profile";
const SECRET_VERIFICATION_TOKEN = "secret-verification-token-profile";
const SECRET_FIELDS = [
  SECRET_EMAIL,
  SECRET_PASSWORD_HASH,
  SECRET_SECRET_KEY,
  SECRET_VERIFICATION_TOKEN
];

function makeRequest() {
  return new NextRequest("http://localhost/api/friend/profile?friendId=2");
}

describe("GET /api/friend/profile avatar stripping", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    hoisted.mockRequireAuth.mockResolvedValue({ user: { id: 1 } });
    hoisted.mockHasAcceptedFriendship.mockResolvedValue(true);
    hoisted.mockFindById.mockResolvedValue({
      id: 2,
      user_id: "user2",
      username: "subject",
      avatar_url: SECRET_AVATAR,
      bio: "bio",
      public_key: "pk",
      email: SECRET_EMAIL,
      password_hash: SECRET_PASSWORD_HASH,
      secret_key_encrypted: SECRET_SECRET_KEY,
      verification_token: SECRET_VERIFICATION_TOKEN
    });
  });

  it("returns no avatarUrl when the viewer is blocked by the friend", async () => {
    hoisted.mockGetBlockStatus.mockResolvedValue({
      blockedBySelf: false,
      blockedByFriend: true,
      blockedSelfAt: null,
      blockedFriendAt: "2026-01-01T00:00:00Z"
    });

    const response = await GET(makeRequest());
    const body = await response.json();

    expect(body.friend.avatarUrl).toBeNull();
    expect(JSON.stringify(body)).not.toContain(SECRET_AVATAR);
    expect(bodyContainsSensitiveField(body, SECRET_FIELDS)).toBe(false);
  });

  it("keeps avatarUrl in the blocker's own view (blockedBySelf only)", async () => {
    hoisted.mockGetBlockStatus.mockResolvedValue({
      blockedBySelf: true,
      blockedByFriend: false,
      blockedSelfAt: "2026-01-01T00:00:00Z",
      blockedFriendAt: null
    });

    const response = await GET(makeRequest());
    const body = await response.json();

    expect(body.friend.avatarUrl).toBe(SECRET_AVATAR);
    expect(bodyContainsSensitiveField(body, SECRET_FIELDS)).toBe(false);
  });
});
