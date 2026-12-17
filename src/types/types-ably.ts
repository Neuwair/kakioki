import type { BlockState, ChatMessage } from "@/types/types-message";
import type {
  EncryptedMessageRecord,
  MessageMetadata,
  MessageStatusMetadata
} from "@/types/types-media";
import type { FriendListEntry, FriendRequestRecord } from "@/types/types-user";
import type Ably from "ably";
import type { Dispatch, SetStateAction } from "react";

export type AblyMessage = {
  name?: string;
  data: unknown;
};

export type AblyChannel = {
  subscribe: (listener: (message: AblyMessage) => void) => unknown;
  unsubscribe: (listener: (message: AblyMessage) => void) => void;
};

export type AblyCapabilityOp =
  | "subscribe"
  | "publish"
  | "presence"
  | "history"
  | "stats"
  | "channel-metadata"
  | "push-subscribe"
  | "push-admin";

export type ChatMessageEvent = {
  type: "chat_message";
  threadId: string;
  clientMessageId: string;
  fromId: number;
  toId: number;
  ciphertext: string;
  nonce: string;
  metadata: MessageMetadata;
  status: MessageStatusMetadata;
  createdAt: string;
  hasFullMetadata?: boolean;
};

export type ChatStatusEvent = {
  type: "chat_status";
  threadId: string;
  clientMessageId: string;
  actorId: number;
  status: MessageStatusMetadata;
  createdAt: string;
};

export type ChatControlEvent =
  | {
      type: "chat_block";
      threadId: string;
      blockerId: number;
      blockedId: number;
      createdAt: string;
    }
  | {
      type: "chat_unblock";
      threadId: string;
      blockerId: number;
      blockedId: number;
      createdAt: string;
    }
  | {
      type: "chat_removed";
      threadId: string;
      initiatorId: number;
      targetId: number;
      createdAt: string;
    }
  | {
      type: "chat_cleared";
      threadId: string;
      initiatorId: number;
      targetId: number;
      createdAt: string;
    };

export type ChatNotificationEvent = {
  type: "chat_thread_created";
  threadId: string;
  fromId: number;
  createdAt: string;
};

export interface FriendUserPayload {
  id: number;
  user_id: string;
  username: string;
  avatar_url?: string;
  bio?: string;
  public_key?: string;
}

export type FriendRealtimeEvent =
  | {
      type: "friend_request_sent";
      request: FriendRequestRecord;
      fromUser: FriendUserPayload;
      toUser: FriendUserPayload;
    }
  | {
      type: "friend_request_cancelled";
      fromUserId: number;
      toUserId: number;
    }
  | {
      type: "friend_request_accepted";
      request: FriendRequestRecord;
      fromUser: FriendUserPayload;
      toUser: FriendUserPayload;
      blockedBySelf: boolean;
      blockedByFriend: boolean;
      blockCreatedAt: string | null;
    }
  | {
      type: "friend_removed";
      initiatorId: number;
      targetId: number;
    }
  | {
      type: "friend_block_updated";
      blockerId: number;
      blockedId: number;
      blocked: boolean;
      createdAt: string;
    }
  | {
      type: "friend_profile_updated";
      user: FriendUserPayload;
    };

export type AccountLifecycleEvent = {
  type: "account_deleted";
  userId: number;
  deletedAt: string;
};

export type FetchEncryptedMessage = (
  targetThreadId: string,
  clientMessageId: string
) => Promise<EncryptedMessageRecord | null>;

export type ChatControlState = {
  updateBlockState: (update: Partial<BlockState>) => void;
  resetState: () => void;
  setThreadId: (value: string | null) => void;
  setError: (value: string | null) => void;
  setMessages: Dispatch<SetStateAction<ChatMessage[]>>;
};

export interface ChatRealtimeParams extends ChatControlState {
  threadId: string;
  friend: FriendListEntry;
  userId: number;
  ensureSharedKey: () => Promise<Uint8Array>;
  fetchEncryptedMessage: FetchEncryptedMessage;
  realtimeDecryptAbortRef: { current: AbortController | null };
  historyDecryptAbortRef: { current: AbortController | null };
}

export type RealtimeClient = InstanceType<typeof Ably.Realtime>;
