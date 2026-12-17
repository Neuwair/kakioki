import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const hoisted = vi.hoisted(() => ({
  mockRequireNotBlocked: vi.fn(),
  mockFindById: vi.fn(),
  mockAddDefaultFriend: vi.fn(),
  mockSendFriendRequest: vi.fn(),
  mockGetOrCreateThread: vi.fn(),
  mockGetBlockStatus: vi.fn(),
  mockPublishFriendEvent: vi.fn(),
  mockRequireAuthenticatedUser: vi.fn()
}));

vi.mock("@/lib/server/chat/helpers/helper-route-chat", () => ({
  requireNotBlocked: hoisted.mockRequireNotBlocked
}));

vi.mock("@/lib", () => ({
  FriendRepository: vi.fn().mockImplementation(function () {
    return {
      addDefaultFriend: hoisted.mockAddDefaultFriend,
      sendFriendRequest: hoisted.mockSendFriendRequest
    };
  }),
  UserRepository: vi.fn().mockImplementation(function () {
    return { findById: hoisted.mockFindById };
  }),
  MessageRepository: vi.fn().mockImplementation(function () {
    return {
      getOrCreateThread: hoisted.mockGetOrCreateThread,
      getBlockStatus: hoisted.mockGetBlockStatus
    };
  })
}));

vi.mock("@/lib/server/auth/server-auth", () => ({
  requireAuthenticatedUser: hoisted.mockRequireAuthenticatedUser
}));

vi.mock("@/lib/server/realtime/ably-server", () => ({
  publishFriendEvent: hoisted.mockPublishFriendEvent
}));

import { requireAuthenticatedUser } from "@/lib/server/auth/server-auth";
import { POST } from "./route";

function makeRequest(body: unknown) {
  return new NextRequest("http://localhost/api/friend/request", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
}

describe("POST /api/friend/request block guard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    hoisted.mockRequireAuthenticatedUser.mockResolvedValue({ id: 1 } as any);
    hoisted.mockFindById.mockResolvedValue({
      id: 2,
      user_id: "user2",
      username: "user2",
      is_default: false
    });
    hoisted.mockRequireNotBlocked.mockResolvedValue(null);
    hoisted.mockPublishFriendEvent.mockResolvedValue(undefined);
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("returns 403 when blocked, before anything is created (normal branch)", async () => {
    hoisted.mockRequireNotBlocked.mockResolvedValue(
      new Response(
        JSON.stringify({ success: false, error: "Messaging is blocked" }),
        { status: 403 }
      )
    );

    const response = await POST(makeRequest({ toUserId: 2 }));

    expect(response.status).toBe(403);
    expect(hoisted.mockRequireNotBlocked).toHaveBeenCalledWith(
      expect.anything(),
      1,
      2
    );
    expect(hoisted.mockSendFriendRequest).not.toHaveBeenCalled();
    expect(hoisted.mockPublishFriendEvent).not.toHaveBeenCalled();
  });

  it("returns 403 when blocked, before anything is created (default-user branch)", async () => {
    hoisted.mockFindById.mockResolvedValue({
      id: 2,
      user_id: "user2",
      username: "user2",
      is_default: true
    });
    hoisted.mockRequireNotBlocked.mockResolvedValue(
      new Response(
        JSON.stringify({ success: false, error: "Messaging is blocked" }),
        { status: 403 }
      )
    );

    const response = await POST(makeRequest({ toUserId: 2 }));

    expect(response.status).toBe(403);
    expect(hoisted.mockRequireNotBlocked).toHaveBeenCalledWith(
      expect.anything(),
      1,
      2
    );
    expect(hoisted.mockAddDefaultFriend).not.toHaveBeenCalled();
    expect(hoisted.mockPublishFriendEvent).not.toHaveBeenCalled();
  });

  it("proceeds when not blocked (normal branch)", async () => {
    hoisted.mockSendFriendRequest.mockResolvedValue({
      id: 1,
      from_id: 1,
      to_id: 2,
      status: "pending"
    });

    const response = await POST(makeRequest({ toUserId: 2 }));

    expect(response.status).toBe(200);
    expect(hoisted.mockSendFriendRequest).toHaveBeenCalledWith(1, 2);
    expect(hoisted.mockPublishFriendEvent).toHaveBeenCalled();
  });

  it("proceeds when not blocked (default-user branch)", async () => {
    hoisted.mockFindById.mockResolvedValue({
      id: 2,
      user_id: "user2",
      username: "user2",
      is_default: true
    });
    hoisted.mockAddDefaultFriend.mockResolvedValue({
      id: 1,
      from_id: 1,
      to_id: 2,
      status: "accepted"
    });
    hoisted.mockGetOrCreateThread.mockResolvedValue({ threadId: "thread-1" });
    hoisted.mockGetBlockStatus.mockResolvedValue({
      blockedBySelf: false,
      blockedByFriend: false,
      blockedSelfAt: null,
      blockedFriendAt: null
    });

    const response = await POST(makeRequest({ toUserId: 2 }));

    expect(response.status).toBe(200);
    expect(hoisted.mockAddDefaultFriend).toHaveBeenCalledWith(1, 2);
    expect(hoisted.mockPublishFriendEvent).toHaveBeenCalled();
  });

  it("returns 200 when publish rejects (normal branch)", async () => {
    hoisted.mockSendFriendRequest.mockResolvedValue({
      id: 1,
      from_id: 1,
      to_id: 2,
      status: "pending"
    });
    hoisted.mockPublishFriendEvent.mockRejectedValue(new Error("ably down"));

    const response = await POST(makeRequest({ toUserId: 2 }));

    expect(response.status).toBe(200);
    expect(hoisted.mockSendFriendRequest).toHaveBeenCalledWith(1, 2);
    expect(hoisted.mockPublishFriendEvent).toHaveBeenCalled();
  });

  it("returns 200 when publish rejects (default-user branch)", async () => {
    hoisted.mockFindById.mockResolvedValue({
      id: 2,
      user_id: "user2",
      username: "user2",
      is_default: true
    });
    hoisted.mockAddDefaultFriend.mockResolvedValue({
      id: 1,
      from_id: 1,
      to_id: 2,
      status: "accepted"
    });
    hoisted.mockGetOrCreateThread.mockResolvedValue({ threadId: "thread-1" });
    hoisted.mockGetBlockStatus.mockResolvedValue({
      blockedBySelf: false,
      blockedByFriend: false,
      blockedSelfAt: null,
      blockedFriendAt: null
    });
    hoisted.mockPublishFriendEvent.mockRejectedValue(new Error("ably down"));

    const response = await POST(makeRequest({ toUserId: 2 }));

    expect(response.status).toBe(200);
    expect(hoisted.mockAddDefaultFriend).toHaveBeenCalledWith(1, 2);
    expect(hoisted.mockPublishFriendEvent).toHaveBeenCalled();
  });
});
