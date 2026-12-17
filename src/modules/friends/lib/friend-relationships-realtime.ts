import type {
  FriendRealtimeEvent,
  FriendUserPayload
} from "@/types/types-ably";
import type { FriendListEntry, FriendListUser } from "@/types/types-user";

export type FriendListStateSetter = (
  updater: (previous: FriendListEntry[]) => FriendListEntry[]
) => void;

function mapFriendUserPayload(payload: FriendUserPayload): FriendListUser {
  return {
    id: payload.id,
    userId: payload.user_id,
    username: payload.username,
    avatarUrl: payload.avatar_url ?? undefined,
    bio: payload.bio ?? undefined,
    publicKey: payload.public_key ?? undefined
  };
}

export function mergeUniqueFriendEntry(
  entries: FriendListEntry[],
  next: FriendListEntry,
  replace = false
): FriendListEntry[] {
  const existingIndex = entries.findIndex(
    (entry) => entry.user.id === next.user.id
  );
  if (existingIndex === -1) {
    return [...entries, next];
  }
  if (replace) {
    const clone = [...entries];
    clone[existingIndex] = next;
    return clone;
  }
  return entries;
}

export function removeFriendUser(
  entries: FriendListEntry[],
  userId: number
): FriendListEntry[] {
  return entries.filter((entry) => entry.user.id !== userId);
}

export function applyFriendRelationshipRealtimeEvent(
  event: FriendRealtimeEvent,
  currentUserId: number,
  setFriends: FriendListStateSetter,
  setIncoming: FriendListStateSetter,
  setOutgoing: FriendListStateSetter,
  refreshSummary: () => Promise<void>
) {
  if (event.type === "friend_request_sent") {
    if (event.request.from_id === currentUserId) {
      const entry: FriendListEntry = {
        user: mapFriendUserPayload(event.toUser),
        request: event.request,
        threadId: null,
        blockedBySelf: false,
        blockedByFriend: false,
        blockCreatedAt: null
      };
      setOutgoing((previous) => mergeUniqueFriendEntry(previous, entry, true));
    } else if (event.request.to_id === currentUserId) {
      const entry: FriendListEntry = {
        user: mapFriendUserPayload(event.fromUser),
        request: event.request,
        threadId: null,
        blockedBySelf: false,
        blockedByFriend: false,
        blockCreatedAt: null
      };
      setIncoming((previous) => mergeUniqueFriendEntry(previous, entry, true));
    }
  } else if (event.type === "friend_request_cancelled") {
    if (event.fromUserId === currentUserId) {
      setOutgoing((previous) => removeFriendUser(previous, event.toUserId));
    } else if (event.toUserId === currentUserId) {
      setIncoming((previous) => removeFriendUser(previous, event.fromUserId));
    }
  } else if (event.type === "friend_request_accepted") {
    const friendUserId =
      event.request.from_id === currentUserId
        ? event.request.to_id
        : event.request.from_id;
    const friendPayload =
      event.request.from_id === currentUserId ? event.toUser : event.fromUser;
    const blockedBySelfForViewer = event.blockedBySelf ?? false;
    const blockedByFriendForViewer = event.blockedByFriend ?? false;
    const mappedUser = mapFriendUserPayload(friendPayload);

    const entry: FriendListEntry = {
      user: blockedByFriendForViewer
        ? { ...mappedUser, avatarUrl: undefined }
        : mappedUser,
      request: event.request,
      threadId: null,
      blockedBySelf: blockedBySelfForViewer,
      blockedByFriend: blockedByFriendForViewer,
      blockCreatedAt: event.blockCreatedAt ?? null
    };

    setFriends((previous) => {
      const existing = previous.find(
        (current) => current.user.id === entry.user.id
      );
      const merged = existing
        ? { ...entry, threadId: existing.threadId ?? null }
        : entry;
      return mergeUniqueFriendEntry(previous, merged, true);
    });
    setIncoming((previous) => removeFriendUser(previous, friendUserId));
    setOutgoing((previous) => removeFriendUser(previous, friendUserId));
    void refreshSummary();
  } else if (event.type === "friend_removed") {
    const otherUserId =
      event.initiatorId === currentUserId ? event.targetId : event.initiatorId;
    setFriends((previous) => removeFriendUser(previous, otherUserId));
  } else if (event.type === "friend_block_updated") {
    if (event.blockedId === currentUserId) {
      const updateEntry = (entry: FriendListEntry): FriendListEntry => {
        if (entry.user.id !== event.blockerId) {
          return entry;
        }
        return {
          ...entry,
          blockedByFriend: event.blocked,
          blockCreatedAt: event.blocked
            ? event.createdAt
            : entry.blockedBySelf
              ? entry.blockCreatedAt
              : null,
          user: event.blocked
            ? { ...entry.user, avatarUrl: undefined }
            : entry.user
        };
      };

      setFriends((previous) => previous.map(updateEntry));
      setIncoming((previous) => previous.map(updateEntry));
      setOutgoing((previous) => previous.map(updateEntry));

      if (!event.blocked) {
        void refreshSummary();
      }
    }
  } else if (event.type === "friend_profile_updated") {
    const updateEntry = (entry: FriendListEntry): FriendListEntry => {
      if (entry.user.id !== event.user.id) {
        return entry;
      }
      return {
        ...entry,
        user: {
          ...entry.user,
          username: event.user.username,
          avatarUrl: entry.blockedByFriend
            ? undefined
            : (event.user.avatar_url ?? entry.user.avatarUrl),
          bio: event.user.bio ?? entry.user.bio
        }
      };
    };

    setFriends((previous) => previous.map(updateEntry));
    setIncoming((previous) => previous.map(updateEntry));
    setOutgoing((previous) => previous.map(updateEntry));
  }
}
