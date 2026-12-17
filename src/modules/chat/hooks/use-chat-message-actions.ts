"use client";

import { postChatAction } from "@/modules/chat/utils/chat/chat-action-api";
import {
  buildRetryOptions,
  executeSendMessage,
  markMessagesAsRead
} from "@/modules/chat/utils/chat/chat-message-actions";
import type {
  SendMessageResult,
  UseChatMessageActionsParams,
  UseChatMessageActionsReturn
} from "@/types/types-message";
import type { SendMessageOptions } from "@/types/types-message";
import { useCallback } from "react";

export function useChatMessageActions({
  friend,
  userId,
  threadId,
  blockState,
  ensureFriendPublicKey,
  ensureSharedKey,
  getCachedSharedKey,
  setMessages,
  setIsSending,
  setThreadId,
  messages
}: UseChatMessageActionsParams): UseChatMessageActionsReturn {
  const sendMessage = useCallback(
    async (
      text: string,
      options?: SendMessageOptions
    ): Promise<SendMessageResult> => {
      return executeSendMessage(
        {
          friend,
          userId,
          threadId,
          blockState,
          ensureFriendPublicKey,
          ensureSharedKey,
          getCachedSharedKey,
          setMessages,
          setIsSending,
          setThreadId
        },
        text,
        options
      );
    },
    [
      blockState,
      ensureFriendPublicKey,
      ensureSharedKey,
      friend,
      getCachedSharedKey,
      setIsSending,
      setMessages,
      setThreadId,
      threadId,
      userId
    ]
  );

  const retryMessage = useCallback(
    async (clientMessageId: string): Promise<SendMessageResult> => {
      const message = messages.find(
        (item) => item.clientMessageId === clientMessageId
      );
      if (!message) {
        return { success: false, error: "Message not found" };
      }
      const retryData = buildRetryOptions(message);
      if (!retryData) {
        return { success: false, error: "Message not found" };
      }
      setMessages((prev) =>
        prev.map((item) =>
          item.clientMessageId === clientMessageId
            ? { ...item, state: "sending", error: undefined }
            : item
        )
      );
      return sendMessage(retryData.text, retryData.options);
    },
    [messages, sendMessage, setMessages]
  );

  const markAsRead = useCallback(
    async (clientMessageIds: string[]) => {
      await markMessagesAsRead(threadId, clientMessageIds, setMessages);
    },
    [setMessages, threadId]
  );

  const nukeMessages = useCallback(async (): Promise<boolean> => {
    if (!friend || !threadId || !userId) {
      return false;
    }
    try {
      await postChatAction(
        "/api/chat/nuke",
        {
          threadId,
          targetUserId: friend.user.id
        },
        "Failed to nuke messages"
      );
      setMessages([]);
      return true;
    } catch (error) {
      console.error("Nuke messages error:", error);
      return false;
    }
  }, [friend, setMessages, threadId, userId]);

  return { sendMessage, retryMessage, markAsRead, nukeMessages };
}
