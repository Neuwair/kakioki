import { beforeEach, describe, expect, it, vi } from "vitest";

const mockGetBlockStatus = vi.fn();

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

import { requireNotBlocked } from "./helper-route-chat";

const mockRepository = {
  getBlockStatus: mockGetBlockStatus
} as unknown as any;

describe("requireNotBlocked guard", () => {
  beforeEach(() => {
    mockGetBlockStatus.mockClear();
  });

  it("returns 403 when blockedBySelf is true", async () => {
    mockGetBlockStatus.mockResolvedValue({
      blockedBySelf: true,
      blockedByFriend: false,
      blockedSelfAt: "2026-01-01T00:00:00Z",
      blockedFriendAt: null
    });

    const result = await requireNotBlocked(mockRepository, 1, 2);

    expect(result).not.toBeNull();
    if (result) {
      expect(result.status).toBe(403);
      const body = await result.json();
      expect(body).toEqual({ success: false, error: "Messaging is blocked" });
    }
  });

  it("returns 403 when blockedByFriend is true", async () => {
    mockGetBlockStatus.mockResolvedValue({
      blockedBySelf: false,
      blockedByFriend: true,
      blockedSelfAt: null,
      blockedFriendAt: "2026-01-01T00:00:00Z"
    });

    const result = await requireNotBlocked(mockRepository, 1, 2);

    expect(result).not.toBeNull();
    if (result) {
      expect(result.status).toBe(403);
    }
  });

  it("returns 403 when both directions are blocked (mutual block)", async () => {
    mockGetBlockStatus.mockResolvedValue({
      blockedBySelf: true,
      blockedByFriend: true,
      blockedSelfAt: "2026-01-01T00:00:00Z",
      blockedFriendAt: "2026-01-02T00:00:00Z"
    });

    const result = await requireNotBlocked(mockRepository, 1, 2);

    expect(result).not.toBeNull();
    if (result) {
      expect(result.status).toBe(403);
    }
  });

  it("returns null when neither direction is blocked", async () => {
    mockGetBlockStatus.mockResolvedValue({
      blockedBySelf: false,
      blockedByFriend: false,
      blockedSelfAt: null,
      blockedFriendAt: null
    });

    const result = await requireNotBlocked(mockRepository, 1, 2);

    expect(result).toBeNull();
  });
});
