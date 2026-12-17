"use client";

import {
  getRealtimeClient,
  ignoreRealtimeCloseError,
  isRealtimeCloseError
} from "@/lib/client/logic/realtime-ably";
import type { FriendRealtimeEvent } from "@/types/types-ably";
import { friendChannel } from "@/lib/events/event-realtime";
import { useAuth } from "@/modules/auth/context/auth-provider";
import { useEffect, useRef } from "react";

type AblyChannel = {
  subscribe: (listener: (message: { data: unknown }) => void) => unknown;
  unsubscribe: (listener: (message: { data: unknown }) => void) => void;
};

export function useFriendRealtime(
  onEvent: (event: FriendRealtimeEvent) => void
) {
  const { user } = useAuth();
  const handlerRef = useRef(onEvent);

  useEffect(() => {
    handlerRef.current = onEvent;
  }, [onEvent]);

  useEffect(() => {
    if (!user) {
      return undefined;
    }

    let isActive = true;
    let channel: AblyChannel | null = null;
    let listener: ((message: { data: unknown }) => void) | null = null;

    const subscribe = async () => {
      try {
        const client = await getRealtimeClient();
        if (!isActive) {
          return;
        }
        channel = client.channels.get(friendChannel(user.id)) as AblyChannel;
        if (!channel) {
          return;
        }
        listener = (message) => {
          const payload = message.data as FriendRealtimeEvent;
          handlerRef.current(payload);
        };
        ignoreRealtimeCloseError(channel.subscribe(listener));
      } catch (error) {
        if (!isRealtimeCloseError(error)) {
          console.error("Friend realtime subscription error:", error);
        }
      }
    };

    void subscribe();

    return () => {
      isActive = false;
      if (channel && listener) {
        channel.unsubscribe(listener);
      }
    };
  }, [user]);
}
