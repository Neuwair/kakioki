"use client";

import { KAKIOKI_CONFIG } from "@/config/kakioki-config";
import {
  getRealtimeClient,
  isRealtimeClientClosing,
  isRealtimeCloseError
} from "@/lib/client/logic/realtime-ably";
import {
  buildPresencePayload,
  CURRENT_USER_PRESENCE_STATUS_EVENT,
  getCurrentUserPresenceStatusStorageKey,
  getStoredCurrentUserPresenceStatus
} from "@/lib/client/logic/status-presence";
import type { PresenceStatus } from "@/types/types-user";
import { APP_PRESENCE_CHANNEL } from "@/lib/events/event-realtime";
import type { RealtimeChannel, RealtimePresence } from "ably";
import { useCallback, useEffect, useRef } from "react";

type PresenceChannel = RealtimeChannel & { presence: RealtimePresence };

const {
  idleTimeoutMs,
  debounceMs,
  minStateDurationMs,
  staleTtlMs,
  activityEvents
} = KAKIOKI_CONFIG.presence;

const PERMANENT_HEARTBEAT_MS = Math.floor(staleTtlMs / 2);
const PRESENCE_RETRY_DELAY_MS = 1_000;
const PRESENCE_MAX_RETRY_ATTEMPTS = 3;
const PRESENCE_LEAVE_TIMEOUT_MS = 3_000;

export function usePresenceSync(userId: number | undefined) {
  const presenceCleanupRef = useRef<() => Promise<void> | undefined>(undefined);
  const pendingLeaveRef = useRef<Promise<void> | null>(null);

  const leavePresence = useCallback(async () => {
    const leave = presenceCleanupRef.current;
    presenceCleanupRef.current = undefined;
    if (leave) {
      await leave();
    }
  }, []);

  useEffect(() => {
    if (!userId) {
      return;
    }

    const controller = new AbortController();
    const { signal } = controller;

    let channel: PresenceChannel | null = null;
    let hasEntered = false;
    let isAutoIdled = false;
    let lastTransitionAt = 0;
    let lastActivityAt = 0;
    let idleTimer: ReturnType<typeof setTimeout> | undefined;
    let debounceTimer: ReturnType<typeof setTimeout> | undefined;
    let permanentHeartbeatTimer: ReturnType<typeof setInterval> | undefined;
    let lastSentStatus: PresenceStatus | null = null;
    let sendChain: Promise<void> = Promise.resolve();
    let retryTimer: ReturnType<typeof setTimeout> | undefined;
    let retryAttempts = 0;

    const raceWithLeaveTimeout = async (promise: Promise<void>) => {
      let timeoutId: ReturnType<typeof setTimeout> | undefined;
      try {
        await Promise.race([
          promise,
          new Promise<void>((resolve) => {
            timeoutId = setTimeout(resolve, PRESENCE_LEAVE_TIMEOUT_MS);
          })
        ]);
      } finally {
        clearTimeout(timeoutId);
      }
    };

    const leaveChannel = async () => {
      const runLeave = async () => {
        if (!hasEntered || isRealtimeClientClosing()) {
          return;
        }
        try {
          await channel?.presence.leave();
          hasEntered = false;
        } catch (err) {
          if (!isRealtimeCloseError(err)) {
            console.error("Presence leave error:", err);
          }
        }
      };

      sendChain = sendChain.then(runLeave).catch(() => {});
      pendingLeaveRef.current = sendChain;
      await raceWithLeaveTimeout(sendChain);
    };

    const presenceCleanup = async () => {
      controller.abort();
      clearTimeout(idleTimer);
      clearTimeout(debounceTimer);
      clearTimeout(retryTimer);
      clearInterval(permanentHeartbeatTimer);
      await leaveChannel();
    };

    presenceCleanupRef.current = presenceCleanup;

    const clearPendingRetry = () => {
      if (retryTimer) {
        clearTimeout(retryTimer);
        retryTimer = undefined;
      }
    };

    const sendPresenceStatus = (
      status: PresenceStatus,
      force = false,
      isRetry = false
    ) => {
      if (!isRetry) {
        clearPendingRetry();
        retryAttempts = 0;
      }

      const run = async () => {
        if (signal.aborted || !channel) {
          return;
        }

        if (!force && lastSentStatus === status) {
          return;
        }

        const isPermanent = getStoredCurrentUserPresenceStatus() !== "online";
        const payload = buildPresencePayload(status, isPermanent);

        try {
          if (!hasEntered) {
            await channel.presence.enter(payload);
            hasEntered = true;
          } else {
            await channel.presence.update(payload);
          }
          lastSentStatus = status;
          lastTransitionAt = Date.now();
          retryAttempts = 0;
          clearPendingRetry();
        } catch (error) {
          const message =
            error instanceof Error ? error.message : String(error ?? "");

          if (/not entered|not present/i.test(message)) {
            if (!hasEntered) {
              return;
            }
            hasEntered = false;
            await run();
            return;
          }

          if (!isRealtimeCloseError(error)) {
            console.error("User presence update error:", error);
          }

          if (
            !signal.aborted &&
            retryAttempts < PRESENCE_MAX_RETRY_ATTEMPTS &&
            getStoredCurrentUserPresenceStatus() === "online"
          ) {
            clearPendingRetry();
            const delay = PRESENCE_RETRY_DELAY_MS * (retryAttempts + 1);
            retryAttempts += 1;
            retryTimer = setTimeout(() => {
              retryTimer = undefined;
              if (!signal.aborted) {
                void sendPresenceStatus(status, true, true);
              }
            }, delay);
          }
        }
      };

      sendChain = sendChain.then(run).catch(() => {});

      return sendChain;
    };

    const updatePresenceStatus = (effectiveStatus?: PresenceStatus) => {
      clearTimeout(debounceTimer);
      const status = effectiveStatus ?? getStoredCurrentUserPresenceStatus();
      debounceTimer = setTimeout(() => {
        void sendPresenceStatus(status);
      }, debounceMs);
    };

    const scheduleIdleCheck = () => {
      const now = Date.now();
      const remainingFromActivity = lastActivityAt + idleTimeoutMs - now;
      const remainingFromTransition =
        lastTransitionAt + minStateDurationMs - now;
      const delay = Math.max(remainingFromActivity, remainingFromTransition);

      if (delay > 0) {
        idleTimer = setTimeout(() => {
          idleTimer = undefined;
          if (signal.aborted) {
            return;
          }
          const manualStatus = getStoredCurrentUserPresenceStatus();
          if (manualStatus === "online") {
            isAutoIdled = true;
            updatePresenceStatus("away");
          }
        }, delay);
      } else if (signal.aborted === false) {
        const manualStatus = getStoredCurrentUserPresenceStatus();
        if (manualStatus === "online") {
          isAutoIdled = true;
          updatePresenceStatus("away");
        }
      }
    };

    const onActivity = () => {
      if (signal.aborted) {
        return;
      }
      lastActivityAt = Date.now();
      if (isAutoIdled && Date.now() - lastTransitionAt >= minStateDurationMs) {
        isAutoIdled = false;
        updatePresenceStatus();
      }
      if (!idleTimer) {
        scheduleIdleCheck();
      }
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        onActivity();
      }
    };

    const handleStoredStatusChange = () => {
      if (signal.aborted) {
        return;
      }
      isAutoIdled = false;
      updatePresenceStatus();
    };

    const handleStorage = (event: StorageEvent) => {
      if (event.key && event.key !== getCurrentUserPresenceStatusStorageKey()) {
        return;
      }
      handleStoredStatusChange();
    };

    const maintainPresence = async () => {
      try {
        const client = await getRealtimeClient();
        if (signal.aborted) {
          return;
        }
        channel = client.channels.get(APP_PRESENCE_CHANNEL);
        await channel.attach();
        if (signal.aborted) {
          return;
        }
        const pendingLeave = pendingLeaveRef.current;
        if (pendingLeave) {
          await raceWithLeaveTimeout(pendingLeave);
          if (pendingLeaveRef.current === pendingLeave) {
            pendingLeaveRef.current = null;
          }
          if (signal.aborted) {
            return;
          }
        }
        void sendPresenceStatus(getStoredCurrentUserPresenceStatus());
        permanentHeartbeatTimer = setInterval(() => {
          if (signal.aborted) {
            return;
          }
          const storedStatus = getStoredCurrentUserPresenceStatus();
          if (storedStatus !== "online") {
            void sendPresenceStatus(storedStatus, true);
          }
        }, PERMANENT_HEARTBEAT_MS);
        if (!signal.aborted) {
          scheduleIdleCheck();
        }
      } catch (error) {
        if (!isRealtimeCloseError(error)) {
          console.error("User presence enter error:", error);
        }
      }
    };

    window.addEventListener(
      CURRENT_USER_PRESENCE_STATUS_EVENT,
      handleStoredStatusChange,
      { signal }
    );
    window.addEventListener("storage", handleStorage, { signal });
    document.addEventListener("visibilitychange", onVisibilityChange, {
      signal
    });

    for (const event of activityEvents) {
      document.addEventListener(event, onActivity, {
        signal,
        passive: true
      });
    }

    void maintainPresence();

    return () => {
      controller.abort();
      clearTimeout(idleTimer);
      clearTimeout(debounceTimer);
      clearTimeout(retryTimer);
      clearInterval(permanentHeartbeatTimer);
      void leaveChannel();
      if (presenceCleanupRef.current === presenceCleanup) {
        presenceCleanupRef.current = undefined;
      }
    };
  }, [userId]);

  return { leavePresence };
}
