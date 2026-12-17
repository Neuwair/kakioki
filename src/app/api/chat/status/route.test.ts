import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const hoisted = vi.hoisted(() => ({
  mockSql: vi.fn(),
  mockGetThreadByPublicId: vi.fn(),
  mockGetBlockStatus: vi.fn(),
  mockGetMessageByClientId: vi.fn(),
  mockUpdateMessageStatusByClientId: vi.fn(),
  mockRequireAuthenticatedUser: vi.fn(),
  mockPublishChatStatus: vi.fn()
}));

vi.mock("@/lib/server/database/db-initialize", () => ({
  sql: hoisted.mockSql,
  DatabaseError: class DatabaseError extends Error {
    originalError?: Error;
    constructor(message: string, originalError?: Error) {
      super(message);
      this.name = "DatabaseError";
      this.originalError = originalError;
    }
  }
}));

vi.mock("@/lib/server/auth/server-auth", () => ({
  requireAuthenticatedUser: hoisted.mockRequireAuthenticatedUser
}));

vi.mock("@/lib/server/realtime/ably-server", () => ({
  publishChatStatus: hoisted.mockPublishChatStatus
}));

vi.mock("@/lib", () => ({
  MessageRepository: vi.fn().mockImplementation(function () {
    return {
      getThreadByPublicId: hoisted.mockGetThreadByPublicId,
      getBlockStatus: hoisted.mockGetBlockStatus,
      getMessageByClientId: hoisted.mockGetMessageByClientId,
      updateMessageStatusByClientId: hoisted.mockUpdateMessageStatusByClientId
    };
  })
}));

import { requireAuthenticatedUser } from "@/lib/server/auth/server-auth";
import { publishChatStatus } from "@/lib/server/realtime/ably-server";
import { POST } from "./route";

function makeRequest(body: unknown) {
  return new NextRequest("http://localhost/api/chat/status", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
}

describe("POST /api/chat/status", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    hoisted.mockRequireAuthenticatedUser.mockResolvedValue({ id: 1 } as any);
    hoisted.mockGetThreadByPublicId.mockResolvedValue({
      threadId: "thread-1",
      userAId: 1,
      userBId: 2
    });
    hoisted.mockGetBlockStatus.mockResolvedValue({
      blockedBySelf: false,
      blockedByFriend: false,
      blockedSelfAt: null,
      blockedFriendAt: null
    });
  });

  it("fetches message before updating and confirms user is participant", async () => {
    hoisted.mockGetMessageByClientId.mockResolvedValue({
      clientMessageId: "msg-1",
      fromId: 2,
      toId: 1,
      threadId: "thread-1",
      statusMetadata: {}
    });
    hoisted.mockUpdateMessageStatusByClientId.mockResolvedValue({
      clientMessageId: "msg-1",
      statusMetadata: { delivery: "read", readAt: "2026-01-01T00:00:00Z" }
    });

    const response = await POST(
      makeRequest({
        threadId: "thread-1",
        messageIds: ["msg-1"],
        status: { delivery: "read" }
      })
    );

    expect(response.status).toBe(200);
    expect(hoisted.mockGetMessageByClientId).toHaveBeenCalledWith(
      "thread-1",
      "msg-1"
    );
    expect(hoisted.mockUpdateMessageStatusByClientId).toHaveBeenCalledWith(
      "msg-1",
      expect.objectContaining({ delivery: "read" })
    );
  });

  it("skips message when user is not a participant", async () => {
    hoisted.mockGetMessageByClientId.mockResolvedValue({
      clientMessageId: "msg-1",
      fromId: 3,
      toId: 4,
      threadId: "thread-1",
      statusMetadata: {}
    });

    const response = await POST(
      makeRequest({
        threadId: "thread-1",
        messageIds: ["msg-1"],
        status: { delivery: "read" }
      })
    );

    expect(response.status).toBe(200);
    expect(hoisted.mockUpdateMessageStatusByClientId).not.toHaveBeenCalled();
  });

  it("server stamps timestamps, ignores client-sent deliveredAt and readAt", async () => {
    hoisted.mockGetMessageByClientId.mockResolvedValue({
      clientMessageId: "msg-1",
      fromId: 2,
      toId: 1,
      threadId: "thread-1",
      statusMetadata: {}
    });
    hoisted.mockUpdateMessageStatusByClientId.mockResolvedValue({
      clientMessageId: "msg-1",
      statusMetadata: {
        delivery: "delivered",
        deliveredAt: "2026-01-01T00:00:00Z"
      }
    });

    await POST(
      makeRequest({
        threadId: "thread-1",
        messageIds: ["msg-1"],
        status: {
          delivery: "delivered",
          foo: "bar",
          deliveredAt: "fake",
          readAt: "fake"
        }
      })
    );

    expect(hoisted.mockUpdateMessageStatusByClientId).toHaveBeenCalledWith(
      "msg-1",
      expect.objectContaining({ delivery: "delivered" })
    );
    const callArg = hoisted.mockUpdateMessageStatusByClientId.mock.calls[0][1];
    expect(callArg.foo).toBeUndefined();
    expect(callArg.readAt).toBeUndefined();
    expect(typeof callArg.deliveredAt).toBe("string");
    expect(callArg.deliveredAt).not.toBe("fake");
  });

  it("ignores forged readAt from sender with no delivery field", async () => {
    hoisted.mockGetMessageByClientId.mockResolvedValue({
      clientMessageId: "msg-1",
      fromId: 2,
      toId: 1,
      threadId: "thread-1",
      statusMetadata: { delivery: "sent" }
    });

    const response = await POST(
      makeRequest({
        threadId: "thread-1",
        messageIds: ["msg-1"],
        status: { readAt: "2026-01-05T00:00:00Z" }
      })
    );

    expect(response.status).toBe(200);
    expect(hoisted.mockUpdateMessageStatusByClientId).not.toHaveBeenCalled();
  });

  it("server stamps readAt when client sends none", async () => {
    hoisted.mockGetMessageByClientId.mockResolvedValue({
      clientMessageId: "msg-1",
      fromId: 2,
      toId: 1,
      threadId: "thread-1",
      statusMetadata: { delivery: "sent" }
    });
    hoisted.mockUpdateMessageStatusByClientId.mockResolvedValue({
      clientMessageId: "msg-1",
      statusMetadata: {
        delivery: "read",
        readAt: "2026-01-10T00:00:00Z",
        deliveredAt: "2026-01-10T00:00:00Z"
      },
      createdAt: "2026-01-10T00:00:00Z"
    });

    const response = await POST(
      makeRequest({
        threadId: "thread-1",
        messageIds: ["msg-1"],
        status: { delivery: "read" }
      })
    );

    expect(response.status).toBe(200);
    expect(hoisted.mockUpdateMessageStatusByClientId).toHaveBeenCalledWith(
      "msg-1",
      expect.objectContaining({ delivery: "read" })
    );
    const callArg = hoisted.mockUpdateMessageStatusByClientId.mock.calls[0][1];
    expect(typeof callArg.readAt).toBe("string");
    expect(callArg.readAt).not.toBeUndefined();
    expect(typeof callArg.deliveredAt).toBe("string");
    expect(callArg.deliveredAt).not.toBeUndefined();
  });

  it("ignores downgrade from read back to delivered", async () => {
    hoisted.mockGetMessageByClientId.mockResolvedValue({
      clientMessageId: "msg-1",
      fromId: 2,
      toId: 1,
      threadId: "thread-1",
      statusMetadata: { delivery: "read", readAt: "2026-01-01T00:00:00Z" }
    });

    const response = await POST(
      makeRequest({
        threadId: "thread-1",
        messageIds: ["msg-1"],
        status: { delivery: "delivered" }
      })
    );

    expect(response.status).toBe(200);
    expect(hoisted.mockUpdateMessageStatusByClientId).not.toHaveBeenCalled();
  });

  it("skips empty update when delivery already matches", async () => {
    hoisted.mockGetMessageByClientId.mockResolvedValue({
      clientMessageId: "msg-1",
      fromId: 2,
      toId: 1,
      threadId: "thread-1",
      statusMetadata: { delivery: "read", readAt: "2026-01-01T00:00:00Z" }
    });

    const response = await POST(
      makeRequest({
        threadId: "thread-1",
        messageIds: ["msg-1"],
        status: { delivery: "read" }
      })
    );

    expect(response.status).toBe(200);
    expect(hoisted.mockUpdateMessageStatusByClientId).not.toHaveBeenCalled();
  });

  it("allows delivery read only from the recipient", async () => {
    hoisted.mockGetMessageByClientId.mockResolvedValue({
      clientMessageId: "msg-1",
      fromId: 1,
      toId: 2,
      threadId: "thread-1",
      statusMetadata: {}
    });

    const response = await POST(
      makeRequest({
        threadId: "thread-1",
        messageIds: ["msg-1"],
        status: { delivery: "read" }
      })
    );

    expect(response.status).toBe(200);
    expect(hoisted.mockUpdateMessageStatusByClientId).not.toHaveBeenCalled();
  });

  it("allows delivery read from the recipient", async () => {
    hoisted.mockGetMessageByClientId.mockResolvedValue({
      clientMessageId: "msg-1",
      fromId: 2,
      toId: 1,
      threadId: "thread-1",
      statusMetadata: {}
    });
    hoisted.mockUpdateMessageStatusByClientId.mockResolvedValue({
      clientMessageId: "msg-1",
      statusMetadata: { delivery: "read", readAt: "2026-01-01T00:00:00Z" }
    });

    const response = await POST(
      makeRequest({
        threadId: "thread-1",
        messageIds: ["msg-1"],
        status: { delivery: "read" }
      })
    );

    expect(response.status).toBe(200);
    expect(hoisted.mockUpdateMessageStatusByClientId).toHaveBeenCalled();
  });

  it("publishes chat_status after successful update", async () => {
    hoisted.mockGetMessageByClientId.mockResolvedValue({
      clientMessageId: "msg-1",
      fromId: 2,
      toId: 1,
      threadId: "thread-1",
      statusMetadata: {}
    });
    hoisted.mockUpdateMessageStatusByClientId.mockResolvedValue({
      clientMessageId: "msg-1",
      statusMetadata: {
        delivery: "delivered",
        deliveredAt: "2026-01-01T00:00:00Z"
      },
      createdAt: "2026-01-01T00:00:00Z"
    });

    await POST(
      makeRequest({
        threadId: "thread-1",
        messageIds: ["msg-1"],
        status: { delivery: "delivered" }
      })
    );

    expect(hoisted.mockPublishChatStatus).toHaveBeenCalledWith({
      type: "chat_status",
      threadId: "thread-1",
      clientMessageId: "msg-1",
      actorId: 1,
      status: { delivery: "delivered", deliveredAt: "2026-01-01T00:00:00Z" },
      createdAt: "2026-01-01T00:00:00Z"
    });
  });
});
