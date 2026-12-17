"use client";

import { useFriendRealtime } from "@/lib/client/logic/realtime-friend";
import type { FriendRealtimeEvent } from "@/types/types-ably";
import { useAuth } from "@/modules/auth/context/auth-provider";
import {
  acceptFriendRelationshipRequest,
  cancelOutgoingFriendRequest,
  declineIncomingFriendRequest,
  fetchFriendRelationships
} from "@/modules/friends/lib/friend-relationships-api";
import {
  applyFriendRelationshipRealtimeEvent,
  mergeUniqueFriendEntry,
  removeFriendUser
} from "@/modules/friends/lib/friend-relationships-realtime";
import type { FriendListEntry, FriendRequestRecord } from "@/types/types-user";
import { useCallback, useEffect, useMemo, useState } from "react";

export function useFriendRelationships() {
  const { user } = useAuth();
  const [friends, setFriends] = useState<FriendListEntry[]>([]);
  const [incoming, setIncoming] = useState<FriendListEntry[]>([]);
  const [outgoing, setOutgoing] = useState<FriendListEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [acceptingIds, setAcceptingIds] = useState<Set<number>>(new Set());
  const [cancelingIds, setCancelingIds] = useState<Set<number>>(new Set());
  const [decliningIds, setDecliningIds] = useState<Set<number>>(new Set());

  const fetchSummary = useCallback(async () => {
    if (!user) {
      return;
    }
    setIsLoading(true);
    setError(null);
    try {
      const data = await fetchFriendRelationships();
      setFriends(data.friends);
      setIncoming(data.incoming);
      setOutgoing(data.outgoing);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err ?? "");
      if (!/NetworkError|Failed to fetch|Load failed/i.test(msg)) {
        console.error("Friend summary fetch error:", err);
      }
      setError(err instanceof Error ? err.message : "Unable to load friends");
    } finally {
      setIsLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (user) {
      const timeoutId = window.setTimeout(() => {
        void fetchSummary();
      }, 0);

      return () => window.clearTimeout(timeoutId);
    }
  }, [fetchSummary, user]);

  const realtimeHandler = useCallback(
    (event: FriendRealtimeEvent) => {
      if (!user) {
        return;
      }
      applyFriendRelationshipRealtimeEvent(
        event,
        user.id,
        setFriends,
        setIncoming,
        setOutgoing,
        fetchSummary
      );
    },
    [fetchSummary, user]
  );

  useFriendRealtime(realtimeHandler);

  const acceptRequest = useCallback(
    async (fromUserId: number) => {
      if (!user) {
        return;
      }
      if (acceptingIds.has(fromUserId)) {
        return;
      }
      setAcceptingIds((prev) => new Set(prev).add(fromUserId));
      try {
        const data = await acceptFriendRelationshipRequest(fromUserId);
        if (data?.request) {
          const entry = incoming.find((item) => item.user.id === fromUserId);
          if (entry) {
            const updatedEntry: FriendListEntry = {
              user: entry.user,
              request: data.request as FriendRequestRecord,
              threadId: entry.threadId,
              blockedBySelf: entry.blockedBySelf,
              blockedByFriend: entry.blockedByFriend,
              blockCreatedAt: entry.blockCreatedAt
            };
            setFriends((prev) =>
              mergeUniqueFriendEntry(prev, updatedEntry, true)
            );
            setIncoming((prev) => removeFriendUser(prev, fromUserId));
          }
        }
        await fetchSummary();
      } catch (err) {
        console.error("Accept friend request error:", err);
      } finally {
        setAcceptingIds((prev) => {
          const next = new Set(prev);
          next.delete(fromUserId);
          return next;
        });
      }
    },
    [acceptingIds, fetchSummary, incoming, user]
  );

  const cancelOutgoing = useCallback(
    async (toUserId: number) => {
      if (cancelingIds.has(toUserId)) {
        return;
      }
      setCancelingIds((prev) => new Set(prev).add(toUserId));
      try {
        await cancelOutgoingFriendRequest(toUserId);
        setOutgoing((prev) => removeFriendUser(prev, toUserId));
      } catch (err) {
        console.error("Cancel outgoing request error:", err);
      } finally {
        setCancelingIds((prev) => {
          const next = new Set(prev);
          next.delete(toUserId);
          return next;
        });
      }
    },
    [cancelingIds]
  );

  const declineIncoming = useCallback(
    async (fromUserId: number) => {
      if (decliningIds.has(fromUserId)) {
        return;
      }
      setDecliningIds((prev) => new Set(prev).add(fromUserId));
      try {
        await declineIncomingFriendRequest(fromUserId);
        setIncoming((prev) => removeFriendUser(prev, fromUserId));
      } catch (err) {
        console.error("Decline incoming request error:", err);
      } finally {
        setDecliningIds((prev) => {
          const next = new Set(prev);
          next.delete(fromUserId);
          return next;
        });
      }
    },
    [decliningIds]
  );

  const state = useMemo(
    () => ({
      friends,
      incoming,
      outgoing,
      isLoading,
      error,
      acceptingIds,
      cancelingIds,
      decliningIds,
      acceptRequest,
      cancelOutgoing,
      declineIncoming,
      refresh: fetchSummary
    }),
    [
      friends,
      incoming,
      outgoing,
      isLoading,
      error,
      acceptingIds,
      cancelingIds,
      decliningIds,
      acceptRequest,
      cancelOutgoing,
      declineIncoming,
      fetchSummary
    ]
  );

  return state;
}
