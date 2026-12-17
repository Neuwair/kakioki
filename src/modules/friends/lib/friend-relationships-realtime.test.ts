import { describe, expect, it, vi } from "vitest";
import { applyFriendRelationshipRealtimeEvent } from "./friend-relationships-realtime";
import type { FriendListEntry } from "@/types/types-user";

const SECRET_AVATAR = "/api/media/asset/secret-avatar-realtime";

function makeSetters(initial: FriendListEntry[]) {
  let friends = initial;
  let incoming: FriendListEntry[] = [];
  let outgoing: FriendListEntry[] = [];
  const setFriends = vi.fn(
    (updater: (prev: FriendListEntry[]) => FriendListEntry[]) => {
      friends = updater(friends);
    }
  );
  const setIncoming = vi.fn(
    (updater: (prev: FriendListEntry[]) => FriendListEntry[]) => {
      incoming = updater(incoming);
    }
  );
  const setOutgoing = vi.fn(
    (updater: (prev: FriendListEntry[]) => FriendListEntry[]) => {
      outgoing = updater(outgoing);
    }
  );
  return {
    setFriends,
    setIncoming,
    setOutgoing,
    getFriends: () => friends,
    getIncoming: () => incoming,
    getOutgoing: () => outgoing
  };
}

function friendEntry(
  overrides: Partial<FriendListEntry> = {}
): FriendListEntry {
  return {
    user: {
      id: 2,
      userId: "user2",
      username: "subject",
      avatarUrl: SECRET_AVATAR
    },
    request: { id: 1, from_id: 1, to_id: 2, status: "accepted" },
    threadId: "thread-1",
    blockedBySelf: false,
    blockedByFriend: false,
    blockCreatedAt: null,
    ...overrides
  };
}

describe("applyFriendRelationshipRealtimeEvent avatar privacy", () => {
  it("clears a stale avatar on friend_profile_updated when blockedByFriend", () => {
    const entry: FriendListEntry = {
      user: {
        id: 2,
        userId: "user2",
        username: "subject",
        avatarUrl: SECRET_AVATAR
      },
      request: { id: 1, from_id: 1, to_id: 2, status: "accepted" },
      threadId: "thread-1",
      blockedBySelf: false,
      blockedByFriend: true,
      blockCreatedAt: "2026-01-01T00:00:00Z"
    };
    const { setFriends, setIncoming, setOutgoing, getFriends } = makeSetters([
      entry
    ]);

    applyFriendRelationshipRealtimeEvent(
      {
        type: "friend_profile_updated",
        user: {
          id: 2,
          user_id: "user2",
          username: "subject",
          avatar_url: SECRET_AVATAR
        }
      },
      1,
      setFriends,
      setIncoming,
      setOutgoing,
      vi.fn(async () => {})
    );

    expect(getFriends()[0]?.user.avatarUrl).toBeUndefined();
  });

  it("does not insert the other user's avatar from friend_request_accepted when blockedByFriend", () => {
    const { setFriends, setIncoming, setOutgoing, getFriends } = makeSetters(
      []
    );

    applyFriendRelationshipRealtimeEvent(
      {
        type: "friend_request_accepted",
        request: { id: 5, from_id: 2, to_id: 1, status: "accepted" },
        fromUser: {
          id: 2,
          user_id: "user2",
          username: "subject",
          avatar_url: SECRET_AVATAR
        },
        toUser: {
          id: 1,
          user_id: "user1",
          username: "viewer",
          avatar_url: "/api/media/asset/viewer-avatar"
        },
        blockedBySelf: false,
        blockedByFriend: true,
        blockCreatedAt: "2026-01-01T00:00:00Z"
      },
      1,
      setFriends,
      setIncoming,
      setOutgoing,
      vi.fn(async () => {})
    );

    expect(getFriends()[0]?.blockedByFriend).toBe(true);
    expect(getFriends()[0]?.user.avatarUrl).toBeUndefined();
    expect(JSON.stringify(getFriends())).not.toContain(SECRET_AVATAR);
  });

  it("uses friend_request_accepted flags as already per-recipient (no perspective swap)", () => {
    const { setFriends, setIncoming, setOutgoing, getFriends } = makeSetters(
      []
    );

    applyFriendRelationshipRealtimeEvent(
      {
        type: "friend_request_accepted",
        request: { id: 6, from_id: 2, to_id: 1, status: "accepted" },
        fromUser: {
          id: 2,
          user_id: "user2",
          username: "subject",
          avatar_url: SECRET_AVATAR
        },
        toUser: {
          id: 1,
          user_id: "user1",
          username: "viewer",
          avatar_url: "/api/media/asset/viewer-avatar"
        },
        blockedBySelf: true,
        blockedByFriend: false,
        blockCreatedAt: "2026-02-01T00:00:00Z"
      },
      1,
      setFriends,
      setIncoming,
      setOutgoing,
      vi.fn(async () => {})
    );

    expect(getFriends()[0]?.blockedBySelf).toBe(true);
    expect(getFriends()[0]?.blockedByFriend).toBe(false);
    expect(getFriends()[0]?.blockCreatedAt).toBe("2026-02-01T00:00:00Z");
    expect(getFriends()[0]?.user.avatarUrl).toBe(SECRET_AVATAR);
  });

  it("sets blockedByFriend and clears the avatar on friend_block_updated (blocked=true) without refresh", () => {
    const { setFriends, setIncoming, setOutgoing, getFriends } = makeSetters([
      friendEntry()
    ]);
    const refreshSummary = vi.fn(async () => {});

    applyFriendRelationshipRealtimeEvent(
      {
        type: "friend_block_updated",
        blockerId: 2,
        blockedId: 1,
        blocked: true,
        createdAt: "2026-04-01T00:00:00Z"
      },
      1,
      setFriends,
      setIncoming,
      setOutgoing,
      refreshSummary
    );

    expect(getFriends()[0]?.blockedByFriend).toBe(true);
    expect(getFriends()[0]?.blockCreatedAt).toBe("2026-04-01T00:00:00Z");
    expect(getFriends()[0]?.user.avatarUrl).toBeUndefined();
    expect(refreshSummary).not.toHaveBeenCalled();
  });

  it("clears blockedByFriend and refreshes to restore the avatar on friend_block_updated (blocked=false)", () => {
    const { setFriends, setIncoming, setOutgoing, getFriends } = makeSetters([
      friendEntry({
        blockedByFriend: true,
        blockCreatedAt: "2026-04-01T00:00:00Z",
        user: {
          id: 2,
          userId: "user2",
          username: "subject",
          avatarUrl: undefined
        }
      })
    ]);
    const refreshSummary = vi.fn(async () => {});

    applyFriendRelationshipRealtimeEvent(
      {
        type: "friend_block_updated",
        blockerId: 2,
        blockedId: 1,
        blocked: false,
        createdAt: "2026-05-01T00:00:00Z"
      },
      1,
      setFriends,
      setIncoming,
      setOutgoing,
      refreshSummary
    );

    expect(getFriends()[0]?.blockedByFriend).toBe(false);
    expect(getFriends()[0]?.blockCreatedAt).toBeNull();
    expect(refreshSummary).toHaveBeenCalledOnce();
  });

  it("ignores friend_block_updated addressed to a different blocked user", () => {
    const { setFriends, setIncoming, setOutgoing, getFriends } = makeSetters([
      friendEntry()
    ]);
    const refreshSummary = vi.fn(async () => {});

    applyFriendRelationshipRealtimeEvent(
      {
        type: "friend_block_updated",
        blockerId: 1,
        blockedId: 2,
        blocked: true,
        createdAt: "2026-04-01T00:00:00Z"
      },
      1,
      setFriends,
      setIncoming,
      setOutgoing,
      refreshSummary
    );

    expect(getFriends()[0]?.blockedByFriend).toBe(false);
    expect(getFriends()[0]?.user.avatarUrl).toBe(SECRET_AVATAR);
    expect(setFriends).not.toHaveBeenCalled();
  });
});
