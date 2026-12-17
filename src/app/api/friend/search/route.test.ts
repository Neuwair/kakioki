import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { bodyContainsSensitiveField } from "@/config/kakioki-test-config";

const hoisted = vi.hoisted(() => ({
  mockSearchUsersFuzzy: vi.fn(),
  mockGetBlockStatusesForUsers: vi.fn(),
  mockRequireAuth: vi.fn()
}));

vi.mock("@/lib", () => ({
  FriendRepository: vi.fn().mockImplementation(function () {
    return { searchUsersFuzzy: hoisted.mockSearchUsersFuzzy };
  }),
  MessageRepository: vi.fn().mockImplementation(function () {
    return { getBlockStatusesForUsers: hoisted.mockGetBlockStatusesForUsers };
  })
}));

vi.mock("@/lib/server/auth/server-auth", () => ({
  requireAuth: hoisted.mockRequireAuth
}));

import { POST } from "./route";

const SECRET_AVATAR = "/api/media/asset/secret-avatar-search";
const SECRET_EMAIL = "secret-email-search@example.test";
const SECRET_PASSWORD_HASH = "secret-password-hash-search";
const SECRET_SECRET_KEY = "secret-key-search";
const SECRET_VERIFICATION_TOKEN = "secret-verification-token-search";
const SECRET_FIELDS = [
  SECRET_EMAIL,
  SECRET_PASSWORD_HASH,
  SECRET_SECRET_KEY,
  SECRET_VERIFICATION_TOKEN
];

function makeRequest() {
  return new NextRequest("http://localhost/api/friend/search", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query: "sub" })
  });
}

describe("POST /api/friend/search avatar stripping", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    hoisted.mockRequireAuth.mockResolvedValue({ user: { id: 1 } });
    hoisted.mockSearchUsersFuzzy.mockResolvedValue([
      {
        id: 2,
        user_id: "user2",
        username: "subject",
        avatar_url: SECRET_AVATAR,
        is_default: false,
        friendship_status: "accepted",
        friendship_id: 3,
        requester_id: 1,
        addressee_id: 2,
        email: SECRET_EMAIL,
        password_hash: SECRET_PASSWORD_HASH,
        secret_key_encrypted: SECRET_SECRET_KEY,
        verification_token: SECRET_VERIFICATION_TOKEN
      },
      {
        id: 3,
        user_id: "user3",
        username: "other",
        avatar_url: "/api/media/asset/other-avatar",
        is_default: false,
        friendship_status: undefined,
        friendship_id: undefined,
        requester_id: undefined,
        addressee_id: undefined,
        email: SECRET_EMAIL,
        password_hash: SECRET_PASSWORD_HASH,
        secret_key_encrypted: SECRET_SECRET_KEY,
        verification_token: SECRET_VERIFICATION_TOKEN
      }
    ]);
    hoisted.mockGetBlockStatusesForUsers.mockResolvedValue(
      new Map([
        [
          2,
          {
            blockedBySelf: false,
            blockedByFriend: true,
            blockedSelfAt: null,
            blockedFriendAt: "2026-01-01T00:00:00Z"
          }
        ],
        [
          3,
          {
            blockedBySelf: false,
            blockedByFriend: false,
            blockedSelfAt: null,
            blockedFriendAt: null
          }
        ]
      ])
    );
  });

  it("strips avatarUrl only for a match who blocked the viewer", async () => {
    const response = await POST(makeRequest());
    const body = await response.json();

    expect(hoisted.mockGetBlockStatusesForUsers).toHaveBeenCalledTimes(1);
    expect(hoisted.mockGetBlockStatusesForUsers).toHaveBeenCalledWith(
      1,
      [2, 3]
    );
    expect(body.results[0].avatarUrl).toBeNull();
    expect(body.results[1].avatarUrl).toBe("/api/media/asset/other-avatar");
    expect(JSON.stringify(body)).not.toContain(SECRET_AVATAR);
    expect(bodyContainsSensitiveField(body, SECRET_FIELDS)).toBe(false);
  });
});
