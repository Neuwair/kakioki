import { beforeEach, describe, expect, it, vi } from "vitest";

const mockGetThreadByPublicId = vi.fn();

vi.mock("@/lib/server/database/db-initialize", () => ({
  sql: vi.fn(),
  DatabaseError: class DatabaseError extends Error {
    originalError?: Error;
    constructor(message: string, originalError?: Error) {
      super(message);
      this.name = "DatabaseError";
      this.originalError = originalError;
    }
  }
}));

import { resolveChatTarget } from "./resolve-chat-target";

const mockRepository = {
  getThreadByPublicId: mockGetThreadByPublicId
} as unknown as any;

describe("resolveChatTarget", () => {
  beforeEach(() => {
    mockGetThreadByPublicId.mockClear();
  });

  it("rejects with thread_mismatch when threadId and targetUserId disagree", async () => {
    mockGetThreadByPublicId.mockResolvedValue({
      threadId: "thread-1",
      userAId: 1,
      userBId: 2
    });

    const result = await resolveChatTarget(
      { userId: 1, threadId: "thread-1", targetUserId: 3 },
      mockRepository
    );

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toBe("thread_mismatch");
    }
  });

  it("accepts when threadId and targetUserId match a participant", async () => {
    mockGetThreadByPublicId.mockResolvedValue({
      threadId: "thread-1",
      userAId: 1,
      userBId: 2
    });

    const result = await resolveChatTarget(
      { userId: 1, threadId: "thread-1", targetUserId: 2 },
      mockRepository
    );

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.targetUserId).toBe(2);
    }
  });

  it("accepts when only threadId is given and target is derived", async () => {
    mockGetThreadByPublicId.mockResolvedValue({
      threadId: "thread-1",
      userAId: 1,
      userBId: 2
    });

    const result = await resolveChatTarget(
      { userId: 1, threadId: "thread-1", targetUserId: undefined },
      mockRepository
    );

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.targetUserId).toBe(2);
    }
  });

  it("rejects when thread is forbidden", async () => {
    mockGetThreadByPublicId.mockResolvedValue({
      threadId: "thread-1",
      userAId: 3,
      userBId: 4
    });

    const result = await resolveChatTarget(
      { userId: 1, threadId: "thread-1", targetUserId: 2 },
      mockRepository
    );

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toBe("forbidden");
    }
  });
});
