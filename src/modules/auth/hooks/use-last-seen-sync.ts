"use client";

import { KAKIOKI_CONFIG } from "@/config/kakioki-config";
import {
  getRealtimeClient,
  isRealtimeClientClosing,
  isRealtimeCloseError
} from "@/lib/client/logic/realtime-ably";
import { useCallback, useEffect, useRef } from "react";

export function useLastSeenSync(
  userId: number | undefined,
  hasLoggedOutRef: { current: boolean }
) {
  useEffect(() => {
    if (!userId) {
      return;
    }

    const LAST_SEEN_INTERVAL_MS = KAKIOKI_CONFIG.presence.lastSeenIntervalMs;
    let isActive = true;
    let intervalId: ReturnType<typeof setInterval> | null = null;
    let lastPersistedAt = 0;

    const persistLastSeen = () => {
      if (hasLoggedOutRef.current || isRealtimeClientClosing()) {
        return;
      }
      if (!isActive) {
        return;
      }
      if (Date.now() - lastPersistedAt < LAST_SEEN_INTERVAL_MS) {
        return;
      }
      lastPersistedAt = Date.now();
      void fetch("/api/auth/presence", {
        method: "POST"
      }).catch((error) => {
        if (hasLoggedOutRef.current) return;
        console.error("Failed to persist last_seen_at:", error);
      });
    };

    const subscribeDisconnect = async () => {
      try {
        const client = await getRealtimeClient();
        if (!isActive) {
          return;
        }
        const onStateChange = (stateChange: { current: string }) => {
          if (
            stateChange.current === "disconnected" ||
            stateChange.current === "closed"
          ) {
            persistLastSeen();
          }
        };
        client.connection.on(onStateChange);
        intervalId = setInterval(persistLastSeen, LAST_SEEN_INTERVAL_MS);
        return () => {
          client.connection.off(onStateChange);
        };
      } catch {
        return undefined;
      }
    };

    const cleanupRef: { current: (() => void) | undefined } = {
      current: undefined
    };

    subscribeDisconnect().then((cleanup) => {
      if (isActive) {
        cleanupRef.current = cleanup;
      }
    });

    return () => {
      isActive = false;
      if (intervalId !== null) {
        clearInterval(intervalId);
      }
      if (cleanupRef.current) {
        cleanupRef.current();
      }
    };
  }, [userId, hasLoggedOutRef]);
}
