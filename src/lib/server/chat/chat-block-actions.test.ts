import { beforeEach, describe, expect, it, vi } from "vitest";

const hoisted = vi.hoisted(() => ({
  mockFindOrCreateChatThread: vi.fn(),
  mockPublishChatControl: vi.fn(),
  mockPublishFriendEvent: vi.fn(),
  mockBlockUser: vi.fn(),
  mockUnblockUser: vi.fn(),
  mockGetBlockStatus: vi.fn(),
  mockFindById: vi.fn()
}));

vi.mock("@/lib", () => ({
  MessageRepository: vi.fn().mockImplementation(function () {
    return {
      blockUser: hoisted.mockBlockUser,
      unblockUser: hoisted.mockUnblockUser,
      getBlockStatus: hoisted.mockGetBlockStatus
    };
  }),
  UserRepository: vi.fn().mockImplementation(function () {
    return { findById: hoisted.mockFindById };
  })
}));

vi.mock("@/lib/server/chat/helpers/helper-route-chat", () => ({
  createChatActionHandler: (
    _repo: unknown,
    _selfTargetError: string,
    action: any
  ) => action,
  findOrCreateChatThread: hoisted.mockFindOrCreateChatThread
}));

vi.mock("@/lib/server/realtime/ably-server", () => ({
  publishChatControl: hoisted.mockPublishChatControl,
  publishFriendEvent: hoisted.mockPublishFriendEvent
}));

import { blockChatUser, unblockChatUser } from "./chat-block-actions";

const mockContext = {
  userId: 1,
  targetUserId: 2,
  thread: { threadId: "thread-1" }
};

describe("chat-block-actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, "error").mockImplementation(() => {});
    hoisted.mockFindById.mockResolvedValue({ id: 2, user_id: "user2" });
    hoisted.mockPublishChatControl.mockResolvedValue(undefined);
    hoisted.mockPublishFriendEvent.mockResolvedValue(undefined);
  });

  describe("blockChatUser", () => {
    it("uses findOrCreateChatThread with createIfMissing false", async () => {
      hoisted.mockFindOrCreateChatThread.mockResolvedValue(mockContext.thread);
      hoisted.mockBlockUser.mockResolvedValue(true);
      hoisted.mockGetBlockStatus.mockResolvedValue({
        blockedBySelf: true,
        blockedByFriend: false,
        blockedSelfAt: "2026-01-01T00:00:00Z",
        blockedFriendAt: null
      });

      await blockChatUser(mockContext as any);

      expect(hoisted.mockFindOrCreateChatThread).toHaveBeenCalledWith(
        expect.anything(),
        1,
        2,
        mockContext.thread,
        false
      );
    });

    it("publishes friend_block_updated but no chat control when no thread exists (block without thread)", async () => {
      hoisted.mockFindOrCreateChatThread.mockResolvedValue(null);
      hoisted.mockBlockUser.mockResolvedValue(true);
      hoisted.mockGetBlockStatus.mockResolvedValue({
        blockedBySelf: true,
        blockedByFriend: false,
        blockedSelfAt: "2026-01-01T00:00:00Z",
        blockedFriendAt: null
      });

      const result = await blockChatUser(mockContext as any);

      expect(hoisted.mockPublishChatControl).not.toHaveBeenCalled();
      expect(hoisted.mockPublishFriendEvent).toHaveBeenCalledWith({
        type: "friend_block_updated",
        blockerId: 1,
        blockedId: 2,
        blocked: true,
        createdAt: "2026-01-01T00:00:00Z"
      });
      const body = await result.json();
      expect(body.threadId).toBeNull();
      expect(body.inserted).toBe(true);
    });

    it("returns 404 when target user does not exist, blockUser not called, nothing published", async () => {
      hoisted.mockFindById.mockResolvedValue(null);

      const result = await blockChatUser(mockContext as any);

      expect(result.status).toBe(404);
      const body = await result.json();
      expect(body).toEqual({ success: false, error: "Target user missing" });
      expect(hoisted.mockFindOrCreateChatThread).not.toHaveBeenCalled();
      expect(hoisted.mockBlockUser).not.toHaveBeenCalled();
      expect(hoisted.mockPublishChatControl).not.toHaveBeenCalled();
      expect(hoisted.mockPublishFriendEvent).not.toHaveBeenCalled();
    });

    it("publishes chat_block when blockUser returns true and thread exists", async () => {
      hoisted.mockFindOrCreateChatThread.mockResolvedValue(mockContext.thread);
      hoisted.mockBlockUser.mockResolvedValue(true);
      hoisted.mockGetBlockStatus.mockResolvedValue({
        blockedBySelf: true,
        blockedByFriend: false,
        blockedSelfAt: "2026-01-01T00:00:00Z",
        blockedFriendAt: null
      });

      await blockChatUser(mockContext as any);

      expect(hoisted.mockPublishChatControl).toHaveBeenCalledWith({
        type: "chat_block",
        threadId: "thread-1",
        blockerId: 1,
        blockedId: 2,
        createdAt: "2026-01-01T00:00:00Z"
      });
      expect(hoisted.mockPublishFriendEvent).toHaveBeenCalledWith({
        type: "friend_block_updated",
        blockerId: 1,
        blockedId: 2,
        blocked: true,
        createdAt: "2026-01-01T00:00:00Z"
      });
    });

    it("does not publish when blockUser returns false (repeated block)", async () => {
      hoisted.mockFindOrCreateChatThread.mockResolvedValue(mockContext.thread);
      hoisted.mockBlockUser.mockResolvedValue(false);

      await blockChatUser(mockContext as any);

      expect(hoisted.mockPublishChatControl).not.toHaveBeenCalled();
      expect(hoisted.mockPublishFriendEvent).not.toHaveBeenCalled();
    });

    it("uses the stored created_at from getBlockStatus in the event", async () => {
      hoisted.mockFindOrCreateChatThread.mockResolvedValue(mockContext.thread);
      hoisted.mockBlockUser.mockResolvedValue(true);
      hoisted.mockGetBlockStatus.mockResolvedValue({
        blockedBySelf: true,
        blockedByFriend: false,
        blockedSelfAt: "2026-01-05T00:00:00Z",
        blockedFriendAt: null
      });

      await blockChatUser(mockContext as any);

      expect(hoisted.mockPublishChatControl).toHaveBeenCalledWith(
        expect.objectContaining({ createdAt: "2026-01-05T00:00:00Z" })
      );
    });

    it("still returns success when publishChatControl and publishFriendEvent reject", async () => {
      hoisted.mockFindOrCreateChatThread.mockResolvedValue(mockContext.thread);
      hoisted.mockBlockUser.mockResolvedValue(true);
      hoisted.mockGetBlockStatus.mockResolvedValue({
        blockedBySelf: true,
        blockedByFriend: false,
        blockedSelfAt: "2026-01-01T00:00:00Z",
        blockedFriendAt: null
      });
      hoisted.mockPublishChatControl.mockRejectedValue(new Error("ably down"));
      hoisted.mockPublishFriendEvent.mockRejectedValue(new Error("ably down"));

      const result = await blockChatUser(mockContext as any);

      expect(hoisted.mockPublishChatControl).toHaveBeenCalled();
      expect(hoisted.mockPublishFriendEvent).toHaveBeenCalled();
      expect(result.status).toBe(200);
      const body = await result.json();
      expect(body.success).toBe(true);
      expect(body.inserted).toBe(true);
      expect(body.blockerId).toBe(1);
      expect(body.blockedId).toBe(2);
    });
  });

  describe("unblockChatUser", () => {
    it("uses findOrCreateChatThread with createIfMissing false", async () => {
      hoisted.mockFindOrCreateChatThread.mockResolvedValue(mockContext.thread);
      hoisted.mockUnblockUser.mockResolvedValue(true);

      await unblockChatUser(mockContext as any);

      expect(hoisted.mockFindOrCreateChatThread).toHaveBeenCalledWith(
        expect.anything(),
        1,
        2,
        mockContext.thread,
        false
      );
    });

    it("publishes friend_block_updated but no chat control when no thread exists (unblock without a thread)", async () => {
      hoisted.mockFindOrCreateChatThread.mockResolvedValue(null);
      hoisted.mockUnblockUser.mockResolvedValue(true);

      const result = await unblockChatUser(mockContext as any);

      expect(hoisted.mockPublishChatControl).not.toHaveBeenCalled();
      expect(hoisted.mockPublishFriendEvent).toHaveBeenCalledWith({
        type: "friend_block_updated",
        blockerId: 1,
        blockedId: 2,
        blocked: false,
        createdAt: expect.any(String)
      });
      const body = await result.json();
      expect(body.threadId).toBeNull();
    });

    it("publishes chat_unblock when removed and thread exists", async () => {
      hoisted.mockFindOrCreateChatThread.mockResolvedValue(mockContext.thread);
      hoisted.mockUnblockUser.mockResolvedValue(true);

      await unblockChatUser(mockContext as any);

      expect(hoisted.mockPublishChatControl).toHaveBeenCalledWith({
        type: "chat_unblock",
        threadId: "thread-1",
        blockerId: 1,
        blockedId: 2,
        createdAt: expect.any(String)
      });
      expect(hoisted.mockPublishFriendEvent).toHaveBeenCalledWith({
        type: "friend_block_updated",
        blockerId: 1,
        blockedId: 2,
        blocked: false,
        createdAt: expect.any(String)
      });
    });

    it("still returns success when publishChatControl and publishFriendEvent reject", async () => {
      hoisted.mockFindOrCreateChatThread.mockResolvedValue(mockContext.thread);
      hoisted.mockUnblockUser.mockResolvedValue(true);
      hoisted.mockPublishChatControl.mockRejectedValue(new Error("ably down"));
      hoisted.mockPublishFriendEvent.mockRejectedValue(new Error("ably down"));

      const result = await unblockChatUser(mockContext as any);

      expect(hoisted.mockPublishChatControl).toHaveBeenCalled();
      expect(hoisted.mockPublishFriendEvent).toHaveBeenCalled();
      expect(result.status).toBe(200);
      const body = await result.json();
      expect(body.success).toBe(true);
      expect(body.removed).toBe(true);
      expect(body.blockerId).toBe(1);
      expect(body.blockedId).toBe(2);
    });

    it("does not publish when removed is false", async () => {
      hoisted.mockFindOrCreateChatThread.mockResolvedValue(mockContext.thread);
      hoisted.mockUnblockUser.mockResolvedValue(false);

      await unblockChatUser(mockContext as any);

      expect(hoisted.mockPublishChatControl).not.toHaveBeenCalled();
      expect(hoisted.mockPublishFriendEvent).not.toHaveBeenCalled();
    });
  });
});
