"use client";

import {
  getRealtimeClient,
  ignoreRealtimeCloseError,
  isRealtimeClientClosing,
  isRealtimeCloseError,
  reauthorizeRealtimeClient
} from "@/lib/client/logic/realtime-ably";
import { userLifecycleChannel } from "@/lib/events/event-realtime";
import type { AccountLifecycleEvent } from "@/types/types-ably";
import { useEffect } from "react";
import type { ChannelStateChange, LifecycleChannel } from "@/types/types-auth";

export function useAccountLifecycle(
  userId: number | undefined,
  logout: () => Promise<void>
) {
  useEffect(() => {
    if (!userId) {
      return undefined;
    }

    let isActive = true;
    let channel: LifecycleChannel | null = null;
    let listener: ((message: { data: unknown }) => void) | null = null;
    let channelStateListener: ((change: ChannelStateChange) => void) | null =
      null;

    const subscribe = async (isRetry = false) => {
      try {
        const client = await getRealtimeClient();
        if (!isActive) {
          return;
        }
        const lifecycleChannelName = userLifecycleChannel(userId);
        channel = client.channels.get(
          lifecycleChannelName
        ) as unknown as LifecycleChannel;

        channelStateListener = (change: ChannelStateChange) => {
          if (change.reason?.code === 40160 && !isRetry && isActive) {
            if (channel && channelStateListener) {
              channel.off(channelStateListener);
            }
            channelStateListener = null;
            void reauthorizeRealtimeClient()
              .then(() => {
                if (isActive) void subscribe(true);
              })
              .catch((error: unknown) => {
                if (
                  !isRealtimeClientClosing() &&
                  !isRealtimeCloseError(error)
                ) {
                  console.error(
                    "Account lifecycle reauthorization error:",
                    error
                  );
                }
              });
          }
        };
        channel.on(
          "failed",
          channelStateListener as (change: ChannelStateChange) => void
        );

        listener = (message) => {
          const payload = message.data as AccountLifecycleEvent;
          if (payload?.type === "account_deleted") {
            console.log(`Account deletion trigger received for user ${userId}`);
            void logout();
          }
        };
        ignoreRealtimeCloseError(channel.subscribe(listener));
      } catch (error) {
        console.error("Account lifecycle subscription error:", error);
      }
    };

    void subscribe();

    return () => {
      isActive = false;
      if (channel && listener) {
        try {
          channel.unsubscribe(listener);
        } catch (unsubscribeError) {
          console.error(
            "Account lifecycle unsubscribe error:",
            unsubscribeError
          );
        }
      }
      if (channel && channelStateListener) {
        try {
          channel.off(channelStateListener);
        } catch {}
      }
    };
  }, [userId, logout]);
}
