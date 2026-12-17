"use client";

import {
  getRealtimeClient,
  ignoreRealtimeCloseError,
  isRealtimeCloseError
} from "@/lib/client/logic/realtime-ably";
import { userChatNotificationChannel } from "@/lib/events/event-realtime";
import type { ChatNotificationEvent } from "@/types/types-ably";
import type { ChatNotificationChannel } from "@/types/types-chat";
import type { FriendListEntry } from "@/types/types-user";
import { useEffect } from "react";

export function useChatNotifications(
  userId: number | undefined,
  friend: FriendListEntry | null,
  threadId: string | null,
  setThreadId: React.Dispatch<React.SetStateAction<string | null>>
) {
  useEffect(() => {
    if (!userId || !friend || threadId) {
      return undefined;
    }
    let isActive = true;
    let channel: ChatNotificationChannel | null = null;
    let listener: ((msg: { data: unknown }) => void) | null = null;
    const subscribe = async () => {
      try {
        const client = await getRealtimeClient();
        if (!isActive) return;
        channel = client.channels.get(
          userChatNotificationChannel(userId)
        ) as unknown as ChatNotificationChannel;
        listener = (message) => {
          const payload = message.data as ChatNotificationEvent | undefined;
          if (
            payload?.type === "chat_thread_created" &&
            payload.fromId === friend.user.id &&
            payload.threadId
          ) {
            setThreadId(payload.threadId);
          }
        };
        ignoreRealtimeCloseError(channel.subscribe(listener));
      } catch (error) {
        if (!isRealtimeCloseError(error)) {
          console.error("Chat notification subscription error:", error);
        }
      }
    };
    void subscribe();
    return () => {
      isActive = false;
      if (channel && listener) {
        try {
          channel.unsubscribe(listener);
        } catch {}
      }
    };
  }, [userId, friend, threadId, setThreadId]);
}
