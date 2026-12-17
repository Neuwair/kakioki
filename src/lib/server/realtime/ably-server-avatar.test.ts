import { beforeEach, describe, expect, it, vi } from "vitest";

const hoisted = vi.hoisted(() => ({
  mockGetBlockStatus: vi.fn(),
  publishCalls: [] as Array<{
    channel: string;
    type: string;
    data: unknown;
  }>
}));

vi.mock("@/lib/server/repositories/repo-message", () => ({
  MessageRepository: vi.fn().mockImplementation(function () {
    return { getBlockStatus: hoisted.mockGetBlockStatus };
  })
}));

vi.mock("ably", () => ({
  Rest: vi.fn().mockImplementation(function () {
    return {
      channels: {
        get: (channel: string) => ({
          publish: async (type: string, data: unknown) => {
            hoisted.publishCalls.push({ channel, type, data });
          }
        })
      }
    };
  })
}));

import { publishFriendEvent, publishFriendProfileUpdated } from "./ably-server";
import { friendChannel } from "@/lib/events/event-realtime";

const SECRET_AVATAR = "/api/media/asset/secret-avatar-1";

function blockStatusFor(blockedPairs: Array<[number, number]>) {
  return async (viewerUserId: number, subjectUserId: number) => {
    const blockedBySelf = blockedPairs.some(
      ([blocker, blocked]) =>
        blocker === viewerUserId && blocked === subjectUserId
    );
    const blockedByFriend = blockedPairs.some(
      ([blocker, blocked]) =>
        blocker === subjectUserId && blocked === viewerUserId
    );
    return {
      blockedBySelf,
      blockedByFriend,
      blockedSelfAt: blockedBySelf ? "2026-02-01T00:00:00Z" : null,
      blockedFriendAt: blockedByFriend ? "2026-03-01T00:00:00Z" : null
    };
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  hoisted.publishCalls.length = 0;
  process.env.ABLY_API_KEY = "test-key";
  process.env.ABLY_SECRET_KEY = "test-key";
});

describe("server avatar stripping in Ably friend events", () => {
  it("strips the blocker's avatar from friend_request_accepted sent to the blocked user, but not the blocker's own view", async () => {
    hoisted.mockGetBlockStatus.mockImplementation(blockStatusFor([[1, 2]]));

    await publishFriendEvent({
      type: "friend_request_accepted",
      request: { id: 9, from_id: 1, to_id: 2, status: "accepted" },
      fromUser: {
        id: 1,
        user_id: "user1",
        username: "blocker",
        avatar_url: SECRET_AVATAR
      },
      toUser: {
        id: 2,
        user_id: "user2",
        username: "blocked",
        avatar_url: "/api/media/asset/blocked-avatar"
      },
      blockedBySelf: false,
      blockedByFriend: true,
      blockCreatedAt: "2026-01-01T00:00:00Z"
    });

    const toBlocked = hoisted.publishCalls.find(
      (call) => call.channel === "user:2:friends"
    );
    const toBlocker = hoisted.publishCalls.find(
      (call) => call.channel === "user:1:friends"
    );

    expect(toBlocked?.data).toMatchObject({
      fromUser: { id: 1, username: "blocker" }
    });
    expect(
      (toBlocked?.data as { fromUser: FriendUserPayloadLike }).fromUser
        .avatar_url
    ).toBeUndefined();
    expect(JSON.stringify(toBlocked?.data)).not.toContain(SECRET_AVATAR);

    expect(toBlocker?.data).toMatchObject({
      toUser: { id: 2, avatar_url: "/api/media/asset/blocked-avatar" }
    });
  });

  it("strips avatars in both directions for a mutual block", async () => {
    hoisted.mockGetBlockStatus.mockImplementation(
      blockStatusFor([
        [1, 2],
        [2, 1]
      ])
    );

    await publishFriendEvent({
      type: "friend_request_accepted",
      request: { id: 10, from_id: 1, to_id: 2, status: "accepted" },
      fromUser: {
        id: 1,
        user_id: "user1",
        username: "one",
        avatar_url: SECRET_AVATAR
      },
      toUser: {
        id: 2,
        user_id: "user2",
        username: "two",
        avatar_url: "/api/media/asset/avatar-two"
      },
      blockedBySelf: true,
      blockedByFriend: true,
      blockCreatedAt: "2026-01-01T00:00:00Z"
    });

    const toOne = hoisted.publishCalls.find(
      (call) => call.channel === "user:1:friends"
    );
    const toTwo = hoisted.publishCalls.find(
      (call) => call.channel === "user:2:friends"
    );
    const toOneData = toOne?.data as {
      fromUser: FriendUserPayloadLike;
      toUser: FriendUserPayloadLike;
    };
    const toTwoData = toTwo?.data as {
      fromUser: FriendUserPayloadLike;
      toUser: FriendUserPayloadLike;
    };

    expect(toOneData.toUser.avatar_url).toBeUndefined();
    expect(toTwoData.fromUser.avatar_url).toBeUndefined();
  });

  it("computes friend_request_accepted block flags per recipient when only one side blocked", async () => {
    hoisted.mockGetBlockStatus.mockImplementation(blockStatusFor([[2, 1]]));

    await publishFriendEvent({
      type: "friend_request_accepted",
      request: { id: 11, from_id: 1, to_id: 2, status: "accepted" },
      fromUser: {
        id: 1,
        user_id: "user1",
        username: "one",
        avatar_url: SECRET_AVATAR
      },
      toUser: {
        id: 2,
        user_id: "user2",
        username: "two",
        avatar_url: "/api/media/asset/avatar-two"
      },
      blockedBySelf: false,
      blockedByFriend: false,
      blockCreatedAt: null
    });

    const toOne = hoisted.publishCalls.find(
      (call) => call.channel === "user:1:friends"
    );
    const toTwo = hoisted.publishCalls.find(
      (call) => call.channel === "user:2:friends"
    );

    expect(toOne?.data).toMatchObject({
      blockedBySelf: false,
      blockedByFriend: true,
      blockCreatedAt: "2026-03-01T00:00:00Z"
    });
    expect(
      (toOne?.data as { toUser: FriendUserPayloadLike }).toUser.avatar_url
    ).toBeUndefined();
    expect(toTwo?.data).toMatchObject({
      blockedBySelf: true,
      blockedByFriend: false,
      blockCreatedAt: "2026-02-01T00:00:00Z"
    });
    expect(
      (toTwo?.data as { fromUser: FriendUserPayloadLike }).fromUser.avatar_url
    ).toBe(SECRET_AVATAR);
  });

  it("publishes friend_block_updated only to friendChannel(blockedId), never to the blocker's channel", async () => {
    hoisted.mockGetBlockStatus.mockImplementation(blockStatusFor([[1, 2]]));

    await publishFriendEvent({
      type: "friend_block_updated",
      blockerId: 1,
      blockedId: 2,
      blocked: true,
      createdAt: "2026-04-01T00:00:00Z"
    });

    expect(hoisted.publishCalls).toEqual([
      {
        channel: "user:2:friends",
        type: "friend_block_updated",
        data: {
          type: "friend_block_updated",
          blockerId: 1,
          blockedId: 2,
          blocked: true,
          createdAt: "2026-04-01T00:00:00Z"
        }
      }
    ]);
    expect(hoisted.publishCalls.map((call) => call.channel)).toEqual([
      friendChannel(2)
    ]);
    expect(
      hoisted.publishCalls.some((call) => call.channel === friendChannel(1))
    ).toBe(false);
  });

  it("on getBlockStatus failure strips only the avatar and sends false block flags", async () => {
    hoisted.mockGetBlockStatus.mockRejectedValue(new Error("db unavailable"));
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    await publishFriendEvent({
      type: "friend_request_accepted",
      request: { id: 12, from_id: 1, to_id: 2, status: "accepted" },
      fromUser: {
        id: 1,
        user_id: "user1",
        username: "one",
        avatar_url: SECRET_AVATAR
      },
      toUser: {
        id: 2,
        user_id: "user2",
        username: "two",
        avatar_url: "/api/media/asset/avatar-two"
      },
      blockedBySelf: true,
      blockedByFriend: true,
      blockCreatedAt: "2026-01-01T00:00:00Z"
    });
    errorSpy.mockRestore();

    const toOne = hoisted.publishCalls.find(
      (call) => call.channel === "user:1:friends"
    );
    const toTwo = hoisted.publishCalls.find(
      (call) => call.channel === "user:2:friends"
    );

    expect(toOne?.data).toMatchObject({
      blockedBySelf: false,
      blockedByFriend: false,
      blockCreatedAt: null
    });
    expect(toTwo?.data).toMatchObject({
      blockedBySelf: false,
      blockedByFriend: false,
      blockCreatedAt: null
    });
    expect(
      (toOne?.data as { toUser: FriendUserPayloadLike }).toUser.avatar_url
    ).toBeUndefined();
    expect(
      (toTwo?.data as { fromUser: FriendUserPayloadLike }).fromUser.avatar_url
    ).toBeUndefined();
    expect(
      (toOne?.data as { fromUser: FriendUserPayloadLike }).fromUser.avatar_url
    ).toBe(SECRET_AVATAR);
  });

  it("strips avatar_url from friend_profile_updated only for recipients blocked by the subject", async () => {
    hoisted.mockGetBlockStatus.mockImplementation(blockStatusFor([[1, 2]]));

    await publishFriendProfileUpdated([2, 3], {
      id: 1,
      user_id: "user1",
      username: "blocker",
      avatar_url: SECRET_AVATAR,
      bio: "new bio"
    });

    const toBlocked = hoisted.publishCalls.find(
      (call) => call.channel === "user:2:friends"
    );
    const toOther = hoisted.publishCalls.find(
      (call) => call.channel === "user:3:friends"
    );

    expect(
      (toBlocked?.data as { user: FriendUserPayloadLike }).user.avatar_url
    ).toBeUndefined();
    expect(JSON.stringify(toBlocked?.data)).not.toContain(SECRET_AVATAR);
    expect(toOther?.data).toMatchObject({
      user: { id: 1, avatar_url: SECRET_AVATAR }
    });
  });

  it("keeps avatars intact when nobody is blocked", async () => {
    hoisted.mockGetBlockStatus.mockImplementation(blockStatusFor([]));

    await publishFriendProfileUpdated([2], {
      id: 1,
      user_id: "user1",
      username: "one",
      avatar_url: SECRET_AVATAR
    });

    expect(hoisted.publishCalls[0]?.data).toMatchObject({
      user: { avatar_url: SECRET_AVATAR }
    });
  });
});

type FriendUserPayloadLike = { avatar_url?: string };
