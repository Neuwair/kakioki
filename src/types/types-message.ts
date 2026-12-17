import type { UploadedMediaItem } from "@/types/types-media";
import type { FriendListEntry } from "@/types/types-user";
import type { Dispatch, RefObject, SetStateAction } from "react";

export interface MessageThreadRecord {
  internalId: number;
  threadId: string;
  userAId: number;
  userBId: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface EncryptedMessageRecord {
  id: number;
  threadPublicId: string;
  threadInternalId: number;
  fromId: number;
  toId: number;
  clientMessageId: string;
  ciphertext: string;
  nonce: string;
  metadata: MessageMetadata;
  statusMetadata: MessageStatusMetadata;
  createdAt: string;
}

export interface EncryptedMediaDescriptor {
  url: string;
  nonce: string;
  ciphertext: string;
  type: "image" | "video" | "file";
  format?: string;
  size?: number;
  digest?: string;
  width?: number;
  height?: number;
  thumbnail?: string | null;
  name?: string;
}

export interface MessageMetadata {
  text?: string;
  media?: EncryptedMediaDescriptor[];
  links?: string[];
  previews?: LinkPreview[];
  extras?: Record<string, unknown>;
}

export interface MessageStatusMetadata {
  delivery?: "sending" | "sent" | "delivered" | "read" | "failed";
  sentAt?: string;
  deliveredAt?: string;
  readAt?: string;
  errorCode?: string;
  retries?: number;
  extras?: Record<string, unknown>;
}

export type LinkPreview = {
  url: string;
  type: "youtube" | "website";
  title?: string;
  description?: string;
  image?: string;
  youtubeId?: string;
  domain?: string;
};

export interface EncryptedKeyParts {
  version: string;
  salt: string;
  nonce: string;
  ciphertext: string;
}

export interface DecodedEncryptedKeyParts {
  version: string;
  salt: Uint8Array;
  nonce: Uint8Array;
  ciphertext: Uint8Array;
}

export interface V2KeyParts {
  version: string;
  nonce: string;
  ciphertext: string;
}

export interface DecodedV2KeyParts {
  version: string;
  nonce: Uint8Array;
  ciphertext: Uint8Array;
}

export type RememberedPrivateKey = {
  userId: number;
  privateKey: Uint8Array;
};

export type StoredRecord = {
  userId: number;
  key: CryptoKey;
  iv: Uint8Array<ArrayBuffer>;
  ciphertext: ArrayBuffer;
};

export type MediaPreview = {
  file: File;
  previewUrl: string;
  type: "image" | "video" | "file";
};

export interface MessageRecordInput {
  id?: number;
  clientMessageId: string;
  fromId: number;
  toId: number;
  ciphertext: string;
  nonce: string;
  metadata?: MessageMetadata | null;
  statusMetadata?: MessageStatusMetadata | null;
  status?: MessageStatusMetadata | null;
  createdAt: string;
}

export interface SendMessageOptions {
  metadata?: MessageMetadata;
  status?: MessageStatusMetadata;
  clientMessageId?: string;
  createdAt?: string;
  mediaPreviews?: MediaPreview[];
  attachments?: UploadedMediaItem[];
}

export interface ChatRetryData {
  text: string;
  options: SendMessageOptions;
}

export type UseMessageScrollReturn = {
  containerRef: RefObject<HTMLDivElement | null>;
  unseenCount: number;
  badgeVisible: boolean;
  scrollToBottom: () => void;
  clearUnseenBadge: () => void;
};

export type DecryptedMedia = {
  source: string;
  type: "image" | "video" | "file";
  format?: string;
  size?: number;
  width?: number;
  height?: number;
  digest?: string;
  thumbnail?: string | null;
  name?: string;
};

export type ChatMessageState =
  "sending" | "sent" | "delivered" | "read" | "error";

export interface ChatMessage {
  id?: number;
  clientMessageId: string;
  senderId: number;
  ciphertext: string;
  nonce: string;
  plaintext: string | null;
  metadata: MessageMetadata;
  media: DecryptedMedia[];
  status: MessageStatusMetadata;
  createdAt: string;
  state: ChatMessageState;
  error?: string;
}

export interface BlockState {
  blockedBySelf: boolean;
  blockedByFriend: boolean;
  createdAt: string | null;
}

export interface SendMessageResult {
  success: boolean;
  message?: ChatMessage;
  error?: string;
}

export interface SendMessageDeps {
  friend: FriendListEntry | null;
  userId: number | undefined;
  threadId: string | null;
  blockState: BlockState;
  ensureFriendPublicKey: () => Promise<string>;
  ensureSharedKey: () => Promise<Uint8Array>;
  getCachedSharedKey: (targetFriendId: number) => Uint8Array | null;
  setMessages: Dispatch<SetStateAction<ChatMessage[]>>;
  setIsSending: Dispatch<SetStateAction<boolean>>;
  setThreadId: Dispatch<SetStateAction<string | null>>;
}

export interface UseChatMessageActionsParams extends SendMessageDeps {
  messages: ChatMessage[];
}

export interface UseChatMessageActionsReturn {
  sendMessage: (
    text: string,
    options?: SendMessageOptions
  ) => Promise<SendMessageResult>;
  retryMessage: (clientMessageId: string) => Promise<SendMessageResult>;
  markAsRead: (clientMessageIds: string[]) => Promise<void>;
  nukeMessages: () => Promise<boolean>;
}

export type ChatMessageSetter = Dispatch<SetStateAction<ChatMessage[]>>;

export interface UseMessageScrollProps {
  messages: ChatMessage[];
  selectedFriend: FriendListEntry | null;
  userId: number | undefined;
  markAsRead: (ids: string[]) => void;
}

export interface MessageListProps {
  messages: ChatMessage[];
  selectedFriend: FriendListEntry | null;
  userId: number | undefined;
  isLoading: boolean;
  markAsRead: (ids: string[]) => void;
  onRetry: (clientMessageId: string) => void;
  onMediaPreview: (source: string) => void;
}

export interface MessageInputProps {
  value?: string;
  onChange?: (value: string) => void;
  onSend?: () => void;
  isSending?: boolean;
  disabled?: boolean;
  onMediaSelect: (event: import("react").ChangeEvent<HTMLInputElement>) => void;
  onEmojiClick: () => void;
  linkPreviews?: import("@/types/types-media").LinkPreview[];
  linkPreviewLoading?: boolean;
  linkPreviewError?: string | null;
  onDismissPreview?: (preview: LinkPreview) => void;
  emojiButtonRef?: React.RefObject<HTMLButtonElement | null>;
}

export interface MessageBubbleProps {
  message: ChatMessage;
  isOwn: boolean;
  onRetry?: (clientMessageId: string) => void;
  onMediaPreview?: (source: string) => void;
}

export interface ChatComposerProps {
  selectedFriend: FriendListEntry | null;
  canSend: boolean;
  blockState: {
    blockedBySelf: boolean;
    blockedByFriend: boolean;
  };
  isSending: boolean;
  sendError: string | null;
  sendMessage: (
    text: string,
    options?: SendMessageOptions
  ) => Promise<SendMessageResult>;
  onSendError: (error: string | null) => void;
  showInputBounce: boolean;
  className?: string;
}

export interface UseChatReturn {
  threadId: string | null;
  messages: ChatMessage[];
  isLoading: boolean;
  isPreparing: boolean;
  isSending: boolean;
  hasMore: boolean;
  isBlocked: boolean;
  blockState: BlockState;
  error: string | null;
  sendMessage: (
    text: string,
    options?: SendMessageOptions
  ) => Promise<SendMessageResult>;
  retryMessage: (clientMessageId: string) => Promise<SendMessageResult>;
  markAsRead: (clientMessageIds: string[]) => Promise<void>;
  blockFriend: () => Promise<boolean>;
  unblockFriend: () => Promise<boolean>;
  removeFriend: () => Promise<boolean>;
  nukeMessages: () => Promise<boolean>;
  loadLatest: () => Promise<void>;
}
