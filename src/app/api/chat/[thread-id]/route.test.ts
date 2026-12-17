import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const hoisted = vi.hoisted(() => ({
  mockFetchThreadMessages: vi.fn(),
  mockGetBlockStatus: vi.fn(),
  mockHasAcceptedFriendship: vi.fn(),
  mockRequireAuthenticatedUser: vi.fn(),
  mockGetChatThreadForUser: vi.fn()
}));

vi.mock("@/lib", () => ({
  MessageRepository: vi.fn().mockImplementation(function () {
    return {
      fetchThreadMessages: hoisted.mockFetchThreadMessages,
      getBlockStatus: hoisted.mockGetBlockStatus
    };
  }),
  FriendRepository: vi.fn().mockImplementation(function () {
    return { hasAcceptedFriendship: hoisted.mockHasAcceptedFriendship };
  })
}));

vi.mock("@/lib/server/auth/server-auth", () => ({
  requireAuthenticatedUser: hoisted.mockRequireAuthenticatedUser
}));

vi.mock("@/lib/server/chat/helpers/helper-route-chat", () => ({
  getChatThreadForUser: hoisted.mockGetChatThreadForUser
}));

import { GET } from "./route";

describe("GET /api/chat/[thread-id] history avatar leak guard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    hoisted.mockRequireAuthenticatedUser.mockResolvedValue({ id: 1 });
    hoisted.mockGetChatThreadForUser.mockResolvedValue({
      threadId: "thread-1",
      userAId: 1,
      userBId: 2
    });
    hoisted.mockFetchThreadMessages.mockResolvedValue([
      {
        id: 1,
        clientMessageId: "msg-1",
        fromId: 2,
        toId: 1,
        ciphertext: "cipher",
        nonce: "nonce",
        metadata: {},
        statusMetadata: {},
        createdAt: "2026-01-01T00:00:00Z"
      }
    ]);
    hoisted.mockHasAcceptedFriendship.mockResolvedValue(true);
  });

  it("contains no avatar payload when the viewer is blocked by the other user", async () => {
    hoisted.mockGetBlockStatus.mockResolvedValue({
      blockedBySelf: false,
      blockedByFriend: true,
      blockedSelfAt: null,
      blockedFriendAt: "2026-01-01T00:00:00Z"
    });

    const response = await GET(
      new NextRequest("http://localhost/api/chat/thread-1"),
      { params: Promise.resolve({ "thread-id": "thread-1" }) }
    );
    const text = await response.text();
    const body = JSON.parse(text) as Record<string, unknown>;

    expect(body.success).toBe(true);
    expect(text).not.toContain("avatar_url");
    expect(text).not.toContain("avatarUrl");
    expect(text).not.toContain("/api/media/asset/");
  });
});
