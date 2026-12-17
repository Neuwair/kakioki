import { KAKIOKI_CONFIG } from "@/config/kakioki-config";
import { useFriendRealtime } from "@/lib/client/logic/realtime-friend";
import type { FriendRealtimeEvent } from "@/types/types-ably";
import { useAuth } from "@/modules/auth/context/auth-provider";
import {
  acceptFriendRequest as acceptFriendRequestRequest,
  cancelFriendRequest as cancelFriendRequestRequest,
  searchFriendResults,
  sendFriendRequest as sendFriendRequestRequest
} from "@/modules/friends/lib/friend-search-api";
import { applyFriendSearchRealtimeEvent } from "@/modules/friends/lib/friend-search-realtime";
import type { FriendSearchItem } from "@/types/types-user";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

export function useFriendSearch() {
  const { user } = useAuth();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<FriendSearchItem[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [requestingIds, setRequestingIds] = useState<Set<number>>(new Set());
  const [cancelingIds, setCancelingIds] = useState<Set<number>>(new Set());
  const [acceptingIds, setAcceptingIds] = useState<Set<number>>(new Set());
  const abortRef = useRef<AbortController | null>(null);
  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      const timeoutId = window.setTimeout(() => {
        setResults([]);
        setIsSearching(false);
        setError(null);
        if (abortRef.current) {
          abortRef.current.abort();
        }
      }, 0);

      return () => window.clearTimeout(timeoutId);
    }

    if (abortRef.current) {
      abortRef.current.abort();
    }
    const controller = new AbortController();
    abortRef.current = controller;
    const timeoutId = window.setTimeout(() => {
      setIsSearching(true);
      setError(null);
    }, 0);

    const searchTimeoutId = window.setTimeout(() => {
      void (async () => {
        try {
          const searchResults = await searchFriendResults(
            trimmed,
            controller.signal
          );
          setResults(searchResults);
          setIsSearching(false);
        } catch (err) {
          if (controller.signal.aborted) {
            return;
          }
          console.error("Friend search fetch error:", err);
          setError("Unable to search for friends");
          setIsSearching(false);
        }
      })();
    }, KAKIOKI_CONFIG.friends.searchDebounceMs);

    return () => {
      window.clearTimeout(timeoutId);
      window.clearTimeout(searchTimeoutId);
      controller.abort();
    };
  }, [query]);

  const updateResult = useCallback(
    (userId: number, updater: (item: FriendSearchItem) => FriendSearchItem) => {
      setResults((prev) =>
        prev.map((item) => (item.id === userId ? updater(item) : item))
      );
    },
    []
  );

  const sendFriendRequest = useCallback(
    async (targetUserId: number): Promise<boolean> => {
      if (requestingIds.has(targetUserId)) {
        return false;
      }

      const previous = results.find((item) => item.id === targetUserId);
      setRequestingIds((prev) => new Set(prev).add(targetUserId));

      try {
        const data = await sendFriendRequestRequest(targetUserId);
        updateResult(targetUserId, (item) => ({
          ...item,
          status: data.status ?? "outgoing",
          requestId: data.request?.id ?? item.requestId,
          requesterId: data.request?.from_id ?? item.requesterId,
          addresseeId: data.request?.to_id ?? item.addresseeId
        }));
        return true;
      } catch (err) {
        console.error("Send friend request error:", err);
        if (previous) {
          updateResult(targetUserId, () => previous);
        }
        setError("Unable to send friend request");
        return false;
      } finally {
        setRequestingIds((prev) => {
          const next = new Set(prev);
          next.delete(targetUserId);
          return next;
        });
      }
    },
    [requestingIds, results, updateResult]
  );

  const cancelFriendRequest = useCallback(
    async (targetUserId: number) => {
      if (cancelingIds.has(targetUserId)) {
        return;
      }

      const previous = results.find((item) => item.id === targetUserId);
      setCancelingIds((prev) => new Set(prev).add(targetUserId));

      try {
        await cancelFriendRequestRequest(targetUserId);
      } catch (err) {
        console.error("Cancel friend request error:", err);
        if (previous) {
          updateResult(targetUserId, () => previous);
        }
        setError("Unable to cancel friend request");
        setCancelingIds((prev) => {
          const next = new Set(prev);
          next.delete(targetUserId);
          return next;
        });
      }
    },
    [cancelingIds, results, updateResult]
  );

  const acceptFriendRequest = useCallback(
    async (sourceUserId: number) => {
      if (acceptingIds.has(sourceUserId)) {
        return;
      }

      const previous = results.find((item) => item.id === sourceUserId);
      setAcceptingIds((prev) => new Set(prev).add(sourceUserId));

      if (previous) {
        updateResult(sourceUserId, (item) => ({
          ...item,
          status: "friends"
        }));
      }

      try {
        const data = await acceptFriendRequestRequest(sourceUserId);
        updateResult(sourceUserId, (item) => ({
          ...item,
          status: "friends",
          requestId: data?.request?.id ?? item.requestId,
          requesterId: data?.request?.from_id ?? item.requesterId,
          addresseeId: data?.request?.to_id ?? item.addresseeId
        }));
      } catch (err) {
        console.error("Accept friend request error:", err);
        if (previous) {
          updateResult(sourceUserId, () => previous);
        }
        setError("Unable to accept friend request");
      } finally {
        setAcceptingIds((prev) => {
          const next = new Set(prev);
          next.delete(sourceUserId);
          return next;
        });
      }
    },
    [acceptingIds, results, updateResult]
  );

  const state = useMemo(
    () => ({
      query,
      setQuery,
      results,
      isSearching,
      error,
      requestingIds,
      cancelingIds,
      acceptingIds,
      sendFriendRequest,
      cancelFriendRequest,
      acceptFriendRequest
    }),
    [
      query,
      results,
      isSearching,
      error,
      requestingIds,
      cancelingIds,
      sendFriendRequest,
      cancelFriendRequest,
      acceptingIds,
      acceptFriendRequest
    ]
  );

  const handleRealtime = useCallback(
    (event: FriendRealtimeEvent) => {
      if (!user) {
        return;
      }

      applyFriendSearchRealtimeEvent(
        event,
        user.id,
        updateResult,
        setRequestingIds,
        setCancelingIds
      );
    },
    [updateResult, user]
  );

  useFriendRealtime(handleRealtime);

  return state;
}
