import { KAKIOKI_CONFIG } from "@/config/kakioki-config";
import type {
  ChatControlEvent,
  ChatMessageEvent,
  ChatStatusEvent
} from "@/types/types-ably";
import { decryptRecord } from "@/modules/chat/utils/chat/chat-encryption";
import {
  getMessageState,
  mergeMessage
} from "@/modules/chat/utils/message/utils-message";
import type {
  AblyChannel,
  AblyMessage,
  ChatControlState,
  FetchEncryptedMessage
} from "@/types/types-ably";
import type { BlockState, ChatMessage } from "@/types/types-message";
import type { MessageRecordInput } from "@/types/types-message";
import type { EncryptedMessageRecord } from "@/types/types-media";
import type { FriendListEntry } from "@/types/types-user";
import type { Dispatch, SetStateAction } from "react";
import { startTransition } from "react";

export function createMessageHandler({
  threadId,
  userId,
  friend,
  ensureSharedKey,
  fetchEncryptedMessage,
  setMessages,
  realtimeDecryptAbortRef,
  isActive
}: {
  threadId: string;
  userId: number;
  friend: FriendListEntry;
  ensureSharedKey: () => Promise<Uint8Array>;
  fetchEncryptedMessage: FetchEncryptedMessage;
  setMessages: Dispatch<SetStateAction<ChatMessage[]>>;
  realtimeDecryptAbortRef: { current: AbortController | null };
  isActive: () => boolean;
}): (message: AblyMessage) => void {
  return (message: AblyMessage) => {
    const payload = message.data as ChatMessageEvent | undefined;
    if (
      !payload ||
      payload.type !== "chat_message" ||
      payload.threadId !== threadId
    ) {
      return;
    }
    if (
      (payload.fromId !== userId && payload.toId !== userId) ||
      (payload.fromId !== friend.user.id && payload.toId !== friend.user.id)
    ) {
      return;
    }
    void (async () => {
      const aborter = new AbortController();
      const previousAborter = realtimeDecryptAbortRef.current;
      realtimeDecryptAbortRef.current = aborter;
      previousAborter?.abort();
      try {
        const needsFetch = payload.hasFullMetadata === false;
        const fallbackRecord: MessageRecordInput = {
          clientMessageId: payload.clientMessageId,
          fromId: payload.fromId,
          toId: payload.toId,
          ciphertext: payload.ciphertext,
          nonce: payload.nonce,
          metadata: payload.metadata ?? {},
          status: payload.status ?? {},
          createdAt: payload.createdAt
        };
        let record: MessageRecordInput | null = null;
        if (needsFetch) {
          const stored = await fetchEncryptedMessage(
            payload.threadId,
            payload.clientMessageId
          );
          if (stored) {
            record = {
              id: stored.id,
              clientMessageId: stored.clientMessageId,
              fromId: stored.fromId,
              toId: stored.toId,
              ciphertext: stored.ciphertext,
              nonce: stored.nonce,
              metadata: stored.metadata,
              statusMetadata: stored.statusMetadata,
              status: stored.statusMetadata,
              createdAt: stored.createdAt
            };
          } else {
            record = fallbackRecord;
          }
        } else {
          record = fallbackRecord;
        }

        if (!record) {
          return;
        }

        const sharedKey = await ensureSharedKey();
        if (aborter.signal.aborted) {
          return;
        }
        if (!isActive()) {
          return;
        }
        const decrypted = await decryptRecord(record, sharedKey);
        if (aborter.signal.aborted) {
          return;
        }
        if (!isActive()) {
          return;
        }
        startTransition(() => {
          setMessages((prev) => mergeMessage(prev, decrypted));
        });
      } catch (err) {
        console.error("Realtime message decrypt error:", err);
      } finally {
        if (realtimeDecryptAbortRef.current === aborter) {
          realtimeDecryptAbortRef.current = null;
        }
      }
    })();
  };
}

export function createStatusHandler({
  threadId,
  setMessages
}: {
  threadId: string;
  setMessages: Dispatch<SetStateAction<ChatMessage[]>>;
}): (message: AblyMessage) => void {
  return (message: AblyMessage) => {
    const payload = message.data as ChatStatusEvent | undefined;
    if (
      !payload ||
      payload.type !== "chat_status" ||
      payload.threadId !== threadId
    ) {
      return;
    }
    startTransition(() => {
      setMessages((prev) =>
        prev.map((entry) => {
          if (entry.clientMessageId !== payload.clientMessageId) {
            return entry;
          }
          const nextStatus = { ...entry.status, ...payload.status };
          const nextState = getMessageState({
            ...entry,
            status: nextStatus
          });
          return { ...entry, status: nextStatus, state: nextState };
        })
      );
    });
  };
}

export function createControlHandler({
  threadId,
  userId,
  friend,
  updateBlockState,
  resetState,
  setThreadId,
  setError,
  setMessages,
  clearErrorTimer
}: ChatControlState & {
  threadId: string;
  userId: number;
  friend: FriendListEntry;
  clearErrorTimer: { current: ReturnType<typeof setTimeout> | null };
}): (message: AblyMessage) => void {
  return (message: AblyMessage) => {
    const payload = message.data as ChatControlEvent | undefined;
    if (!payload || payload.threadId !== threadId) {
      return;
    }
    if (payload.type === "chat_block") {
      if (
        payload.blockerId === userId &&
        payload.blockedId === friend.user.id
      ) {
        updateBlockState({
          blockedBySelf: true,
          createdAt: payload.createdAt
        });
      } else if (
        payload.blockerId === friend.user.id &&
        payload.blockedId === userId
      ) {
        updateBlockState({
          blockedByFriend: true,
          createdAt: payload.createdAt
        });
      }
    } else if (payload.type === "chat_unblock") {
      if (
        payload.blockerId === userId &&
        payload.blockedId === friend.user.id
      ) {
        updateBlockState({ blockedBySelf: false, createdAt: null });
      } else if (
        payload.blockerId === friend.user.id &&
        payload.blockedId === userId
      ) {
        updateBlockState({ blockedByFriend: false, createdAt: null });
      }
    } else if (payload.type === "chat_removed") {
      if (payload.threadId === threadId) {
        resetState();
        setThreadId(null);
        if (payload.initiatorId !== userId) {
          setError("Friend removed the conversation");
        } else {
          setError("Conversation removed");
        }
      }
    } else if (payload.type === "chat_cleared") {
      if (payload.threadId === threadId) {
        setMessages([]);
        setError("Conversation messages cleared");
        if (clearErrorTimer.current) {
          clearTimeout(clearErrorTimer.current);
        }
        clearErrorTimer.current = setTimeout(() => {
          setError(null);
          clearErrorTimer.current = null;
        }, KAKIOKI_CONFIG.ui.toastDuration);
      }
    }
  };
}
