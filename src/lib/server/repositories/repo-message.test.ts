import { beforeEach, describe, expect, it, vi } from "vitest";

const hoisted = vi.hoisted(() => ({
  mockSql: vi.fn()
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

import { MessageRepository } from "./repo-message";

describe("MessageRepository block logic", () => {
  const repo = new MessageRepository();

  beforeEach(() => {
    hoisted.mockSql.mockClear();
  });

  describe("getBlockStatus", () => {
    it("returns both directions independently for mutual blocks", async () => {
      hoisted.mockSql.mockResolvedValue([
        { blocker_id: 1, blocked_id: 2, created_at: "2026-01-01T00:00:00Z" },
        { blocker_id: 2, blocked_id: 1, created_at: "2026-01-02T00:00:00Z" }
      ]);

      const result = await repo.getBlockStatus(1, 2);

      expect(result.blockedBySelf).toBe(true);
      expect(result.blockedByFriend).toBe(true);
      expect(result.blockedSelfAt).toBe("2026-01-01T00:00:00Z");
      expect(result.blockedFriendAt).toBe("2026-01-02T00:00:00Z");
    });

    it("returns only blockedBySelf when only self blocked the other", async () => {
      hoisted.mockSql.mockResolvedValue([
        { blocker_id: 1, blocked_id: 2, created_at: "2026-01-01T00:00:00Z" }
      ]);

      const result = await repo.getBlockStatus(1, 2);

      expect(result.blockedBySelf).toBe(true);
      expect(result.blockedByFriend).toBe(false);
      expect(result.blockedSelfAt).toBe("2026-01-01T00:00:00Z");
      expect(result.blockedFriendAt).toBe(null);
    });

    it("returns only blockedByFriend when only the friend blocked self", async () => {
      hoisted.mockSql.mockResolvedValue([
        { blocker_id: 2, blocked_id: 1, created_at: "2026-01-01T00:00:00Z" }
      ]);

      const result = await repo.getBlockStatus(1, 2);

      expect(result.blockedBySelf).toBe(false);
      expect(result.blockedByFriend).toBe(true);
      expect(result.blockedSelfAt).toBe(null);
      expect(result.blockedFriendAt).toBe("2026-01-01T00:00:00Z");
    });

    it("returns all false when no blocks exist", async () => {
      hoisted.mockSql.mockResolvedValue([]);

      const result = await repo.getBlockStatus(1, 2);

      expect(result.blockedBySelf).toBe(false);
      expect(result.blockedByFriend).toBe(false);
      expect(result.blockedSelfAt).toBe(null);
      expect(result.blockedFriendAt).toBe(null);
    });
  });

  describe("getBlockStatusesForUsers", () => {
    it("returns flags for all requested IDs from a single query", async () => {
      hoisted.mockSql.mockResolvedValue([
        { blocker_id: 1, blocked_id: 2, created_at: "2026-01-01T00:00:00Z" },
        { blocker_id: 3, blocked_id: 1, created_at: "2026-01-02T00:00:00Z" },
        { blocker_id: 1, blocked_id: 9, created_at: "2026-01-03T00:00:00Z" }
      ]);

      const result = await repo.getBlockStatusesForUsers(1, [2, 3, 4]);

      expect(hoisted.mockSql).toHaveBeenCalledTimes(1);
      expect(result.get(2)).toEqual({
        blockedBySelf: true,
        blockedByFriend: false,
        blockedSelfAt: "2026-01-01T00:00:00Z",
        blockedFriendAt: null
      });
      expect(result.get(3)).toEqual({
        blockedBySelf: false,
        blockedByFriend: true,
        blockedSelfAt: null,
        blockedFriendAt: "2026-01-02T00:00:00Z"
      });
      expect(result.get(4)).toEqual({
        blockedBySelf: false,
        blockedByFriend: false,
        blockedSelfAt: null,
        blockedFriendAt: null
      });
      expect(result.has(9)).toBe(false);
    });

    it("returns an empty map without querying when there are no IDs", async () => {
      const result = await repo.getBlockStatusesForUsers(1, []);

      expect(result.size).toBe(0);
      expect(hoisted.mockSql).not.toHaveBeenCalled();
    });
  });

  describe("blockUser", () => {
    it("returns true when a row is actually inserted", async () => {
      hoisted.mockSql.mockResolvedValue([{ id: 1 }]);

      const result = await repo.blockUser(1, 2);

      expect(result).toBe(true);
    });

    it("returns false when the row already exists (repeated block)", async () => {
      hoisted.mockSql.mockResolvedValue([]);

      const result = await repo.blockUser(1, 2);

      expect(result).toBe(false);
    });
  });

  describe("storeEncryptedMessage", () => {
    const threadRow = {
      id: 1,
      thread_id: "thread-1",
      user_a_id: 1,
      user_b_id: 2,
      created_at: "2026-01-01T00:00:00Z",
      updated_at: "2026-01-01T00:00:00Z"
    };

    const insertRow = {
      id: 1,
      thread_id: 1,
      from_id: 1,
      to_id: 2,
      client_message_id: "msg-1",
      ciphertext: "cipher",
      nonce: "nonce",
      metadata: "{}",
      status_metadata: "{}",
      created_at: "2026-01-01T00:00:00Z"
    };

    it("throws DatabaseError when conflict is from a different sender or thread", async () => {
      hoisted.mockSql
        .mockResolvedValueOnce([threadRow])
        .mockResolvedValueOnce([]);

      await expect(
        repo.storeEncryptedMessage({
          threadPublicId: "thread-1",
          fromId: 1,
          toId: 2,
          clientMessageId: "msg-1",
          ciphertext: "cipher",
          nonce: "nonce"
        })
      ).rejects.toThrow("message_id_already_used");

      const conflictSql = hoisted.mockSql.mock.calls[1][0].join("");
      expect(conflictSql).toContain("messages.from_id = EXCLUDED.from_id");
      expect(conflictSql).toContain("messages.thread_id = EXCLUDED.thread_id");
      expect(conflictSql).not.toContain(
        "status_metadata = EXCLUDED.status_metadata"
      );
    });

    it("returns the stored message when same sender and thread", async () => {
      hoisted.mockSql
        .mockResolvedValueOnce([threadRow])
        .mockResolvedValueOnce([insertRow]);

      const result = await repo.storeEncryptedMessage({
        threadPublicId: "thread-1",
        fromId: 1,
        toId: 2,
        clientMessageId: "msg-1",
        ciphertext: "cipher",
        nonce: "nonce"
      });

      expect(result.clientMessageId).toBe("msg-1");
      expect(result.fromId).toBe(1);
      expect(result.toId).toBe(2);
    });
  });
});
