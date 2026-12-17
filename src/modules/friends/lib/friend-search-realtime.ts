import type { FriendRealtimeEvent } from "@/types/types-ably";
import type { FriendSearchItem } from "@/types/types-user";

type UpdateSearchResult = (
  userId: number,
  updater: (item: FriendSearchItem) => FriendSearchItem
) => void;

type SetIdState = (updater: (previous: Set<number>) => Set<number>) => void;

export function applyFriendSearchRealtimeEvent(
  event: FriendRealtimeEvent,
  currentUserId: number,
  updateResult: UpdateSearchResult,
  setRequestingIds: SetIdState,
  setCancelingIds: SetIdState
) {
  if (event.type === "friend_request_sent") {
    if (event.request.from_id === currentUserId) {
      updateResult(event.request.to_id, (item) => ({
        ...item,
        status: "outgoing",
        requestId: event.request.id,
        requesterId: event.request.from_id,
        addresseeId: event.request.to_id
      }));
      setRequestingIds((previous) => {
        const next = new Set(previous);
        next.delete(event.request.to_id);
        return next;
      });
    } else if (event.request.to_id === currentUserId) {
      updateResult(event.request.from_id, (item) => ({
        ...item,
        status: "incoming",
        requestId: event.request.id,
        requesterId: event.request.from_id,
        addresseeId: event.request.to_id
      }));
    }
  } else if (event.type === "friend_request_cancelled") {
    if (event.fromUserId === currentUserId) {
      updateResult(event.toUserId, (item) => ({
        ...item,
        status: "none",
        requestId: null,
        requesterId: null,
        addresseeId: null
      }));
      setCancelingIds((previous) => {
        const next = new Set(previous);
        next.delete(event.toUserId);
        return next;
      });
    } else if (event.toUserId === currentUserId) {
      updateResult(event.fromUserId, (item) => ({
        ...item,
        status: "none",
        requestId: null,
        requesterId: null,
        addresseeId: null
      }));
    }
  } else if (event.type === "friend_request_accepted") {
    if (event.request.from_id === currentUserId) {
      updateResult(event.request.to_id, (item) => ({
        ...item,
        status: "friends",
        requestId: event.request.id,
        requesterId: event.request.from_id,
        addresseeId: event.request.to_id
      }));
    } else if (event.request.to_id === currentUserId) {
      updateResult(event.request.from_id, (item) => ({
        ...item,
        status: "friends",
        requestId: event.request.id,
        requesterId: event.request.from_id,
        addresseeId: event.request.to_id
      }));
    }
  }
}
