"use client";

import {
  getRealtimeClient,
  ignoreRealtimeCloseError,
  isRealtimeCloseError
} from "@/lib/client/logic/realtime-ably";
import {
  CURRENT_USER_PRESENCE_STATUS_EVENT,
  DEFAULT_PRESENCE_STATUS,
  getStoredCurrentUserPresenceStatus
} from "@/lib/client/logic/status-presence";
import {
  hasPermanentOfflinePresence,
  readPresenceStatus,
  readPresenceUpdatedAt,
  resolvePresenceStatusFromClientId
} from "@/lib/client/logic/presence-resolution";
import type {
  PresenceChannel,
  PresenceResult,
  PresenceStatus
} from "@/types/types-user";
import { APP_PRESENCE_CHANNEL } from "@/lib/events/event-realtime";
import { useAuth } from "@/modules/auth/context/auth-provider";
import type { PresenceMessage } from "ably";
import { useEffect, useRef, useState } from "react";

const ONLINE_ACTIONS: PresenceMessage["action"][] = [
  "enter",
  "present",
  "update"
];

export function useUserPresence(
  targetUserId: number | null,
  enabled = true
): PresenceResult {
  const [status, setStatus] = useState<PresenceStatus>("offline");
  const [isReady, setIsReady] = useState(false);
  const [isPermanent, setIsPermanent] = useState(false);
  const [resolvedTargetUserId, setResolvedTargetUserId] = useState<
    number | null
  >(null);
  const latestUpdatedAtRef = useRef<number>(0);

  useEffect(() => {
    if (targetUserId === null || !enabled) {
      latestUpdatedAtRef.current = 0;
      return;
    }

    const targetClientId = targetUserId.toString();
    let isActive = true;
    let channel: PresenceChannel | null = null;
    let listener: ((message: PresenceMessage) => void) | null = null;
    latestUpdatedAtRef.current = 0;

    const applyFromMembers = async () => {
      if (!channel) {
        return;
      }
      try {
        const all = await channel.presence.get();
        if (!isActive) {
          return;
        }
        latestUpdatedAtRef.current = all
          .filter((member) => member.clientId === targetClientId)
          .reduce(
            (latestUpdatedAt, member) =>
              Math.max(latestUpdatedAt, readPresenceUpdatedAt(member.data)),
            0
          );
        const resolved = resolvePresenceStatusFromClientId(all, targetClientId);
        setResolvedTargetUserId(targetUserId);
        setStatus(resolved);
        setIsPermanent(
          resolved === "offline" &&
            hasPermanentOfflinePresence(all, targetClientId)
        );
        setIsReady(true);
      } catch (error) {
        if (!isRealtimeCloseError(error)) {
          console.error("Presence state fetch error:", error);
        }
        if (isActive) {
          setResolvedTargetUserId(targetUserId);
          setStatus("offline");
          setIsPermanent(false);
          setIsReady(true);
        }
      }
    };

    const subscribe = async () => {
      try {
        const client = await getRealtimeClient();
        if (!isActive) {
          return;
        }
        setResolvedTargetUserId(null);
        setIsReady(false);
        channel = client.channels.get(
          APP_PRESENCE_CHANNEL
        ) as unknown as PresenceChannel;
        await channel.attach();
        if (!isActive) {
          return;
        }

        await applyFromMembers();
        if (!isActive) {
          return;
        }

        listener = async (message: PresenceMessage) => {
          if (!isActive || message.clientId !== targetClientId) {
            return;
          }

          const incomingUpdatedAt = readPresenceUpdatedAt(message.data);
          if (incomingUpdatedAt < latestUpdatedAtRef.current) {
            return;
          }
          latestUpdatedAtRef.current = incomingUpdatedAt;

          if (ONLINE_ACTIONS.includes(message.action)) {
            const memberStatus = readPresenceStatus(message.data);
            if (memberStatus === "online") {
              setResolvedTargetUserId(targetUserId);
              setStatus("online");
              setIsPermanent(false);
              setIsReady(true);
              return;
            }
          }

          await applyFromMembers();
        };

        ignoreRealtimeCloseError(channel.presence.subscribe(listener));
      } catch (error) {
        if (!isRealtimeCloseError(error)) {
          console.error("User presence subscription error:", error);
        }
        if (isActive) {
          setResolvedTargetUserId(targetUserId);
          setStatus("offline");
          setIsPermanent(false);
          setIsReady(false);
        }
      }
    };

    void subscribe();

    return () => {
      isActive = false;
      if (channel && listener) {
        try {
          channel.presence.unsubscribe(listener);
        } catch (unsubscribeError) {
          console.error("Presence unsubscribe error:", unsubscribeError);
        }
      }
    };
  }, [targetUserId, enabled]);

  const hasResolvedTarget =
    enabled && targetUserId !== null && resolvedTargetUserId === targetUserId;

  return {
    status: hasResolvedTarget ? status : "offline",
    isReady: hasResolvedTarget ? isReady : false,
    isPermanent: hasResolvedTarget ? isPermanent : false
  };
}

export function useCurrentUserPresence(): PresenceResult {
  const { user } = useAuth();
  const [storedStatus, setStoredStatus] = useState<PresenceStatus>(
    DEFAULT_PRESENCE_STATUS
  );

  useEffect(() => {
    const syncStoredStatus = () => {
      setStoredStatus(getStoredCurrentUserPresenceStatus());
    };
    syncStoredStatus();
    window.addEventListener(
      CURRENT_USER_PRESENCE_STATUS_EVENT,
      syncStoredStatus
    );
    window.addEventListener("storage", syncStoredStatus);
    return () => {
      window.removeEventListener(
        CURRENT_USER_PRESENCE_STATUS_EVENT,
        syncStoredStatus
      );
      window.removeEventListener("storage", syncStoredStatus);
    };
  }, []);

  const isPermanent = storedStatus === "away" || storedStatus === "offline";
  const presence = useUserPresence(user?.id ?? null, !isPermanent);

  if (isPermanent) {
    return { status: storedStatus, isReady: true, isPermanent: true };
  }

  return presence;
}
