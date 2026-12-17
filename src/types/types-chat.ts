import type {
  BlockState,
  ChatMessage,
  DecryptedMedia
} from "@/types/types-message";
import type { ChatAlertAnimation } from "@/types/types-style";
import type { FriendListEntry } from "@/types/types-user";
import type { Dispatch, SetStateAction } from "react";

export interface ChatKeyUser {
  id: number;
  publicKey?: string;
  secretKeyEncrypted?: string;
}

export interface ChatKeyManager {
  isPrivateKeyReady: boolean;
  friendPublicKey: string | null;
  setFriendPublicKey: Dispatch<SetStateAction<string | null>>;
  getCachedSharedKey: (targetFriendId: number) => Uint8Array | null;
  ensureFriendPublicKey: () => Promise<string>;
  ensureSharedKey: () => Promise<Uint8Array>;
  clearKeyCache: () => void;
}

export interface EncryptedMediaItems {
  descriptors: import("@/types/types-media").EncryptedMediaDescriptor[];
  decrypted: DecryptedMedia[];
}

type WritableRefObject<T> = React.RefObject<T> & { current: T };

export interface ChatActionDeps {
  friend: FriendListEntry | null;
  threadId: string | null;
  setThreadId: Dispatch<SetStateAction<string | null>>;
  setMessages: Dispatch<SetStateAction<ChatMessage[]>>;
  updateBlockState: (update: Partial<BlockState>) => void;
}

export interface LoadHistoryDeps {
  friend: FriendListEntry | null;
  loadSequenceRef: WritableRefObject<number>;
  activeFriendIdRef: WritableRefObject<number | null>;
  activeThreadIdRef: WritableRefObject<string | null>;
  historyDecryptAbortRef: WritableRefObject<AbortController | null>;
  ensureSharedKey: () => Promise<Uint8Array>;
  setIsThreadPreparing: Dispatch<SetStateAction<boolean>>;
  setIsLoading: Dispatch<SetStateAction<boolean>>;
  setMessages: Dispatch<SetStateAction<ChatMessage[]>>;
  setHasMore: Dispatch<SetStateAction<boolean>>;
  setThreadId: Dispatch<SetStateAction<string | null>>;
  setBlockState: Dispatch<SetStateAction<BlockState>>;
  setError: Dispatch<SetStateAction<string | null>>;
}

export interface ChatActionResponse {
  success?: boolean;
  error?: string;
  threadId?: string;
}

export interface ChatActionPayload {
  threadId: string | null;
  targetUserId: number;
}

export interface UseChatState {
  friend: FriendListEntry | null;
}

export interface ChatNotificationChannel {
  subscribe: (listener: (message: { data: unknown }) => void) => unknown;
  unsubscribe: (listener: (message: { data: unknown }) => void) => void;
}

export interface UseChatActionsProps {
  selectedFriend: FriendListEntry | null;
  blockState: {
    blockedBySelf: boolean;
    blockedByFriend: boolean;
  };
  chatError: string | null;
  blockFriend: () => Promise<boolean>;
  unblockFriend: () => Promise<boolean>;
  removeFriend: () => Promise<boolean>;
  nukeMessages: () => Promise<boolean>;
  setSendError: (error: string | null) => void;
  onRemoved: () => void;
}
export interface UseChatActionsReturn {
  isUpdatingBlock: boolean;
  isRemovingFriend: boolean;
  isNukingMessages: boolean;
  isNukeDialogOpen: boolean;
  chatAlert: string | null;
  chatAlertAnimation: ChatAlertAnimation;
  handleToggleBlock: () => void;
  handleRemoveFriend: () => void;
  handleNukeMessages: () => void;
  executeNukeMessages: () => void;
  closeNukeDialog: () => void;
}

export interface NukeConfirmDialogProps {
  isOpen: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export interface ActionButtonProps {
  onClick: () => void;
  disabled: boolean;
  ariaLabel: string;
  title: string;
  icon: import("react").ReactNode;
  className: string;
  loading?: boolean;
}

export interface ChatActionButtonsProps {
  blockState: {
    blockedBySelf: boolean;
    blockedByFriend: boolean;
  };
  isUpdatingBlock: boolean;
  isRemovingFriend: boolean;
  isNukingMessages: boolean;
  isUserPreviewVisible: boolean;
  onToggleBlock: () => void;
  onRemoveFriend: () => void;
  onNukeMessages: () => void;
  onToggleUserPreview: () => void;
}

export interface SocialLink {
  label: string;
  href: string;
  ariaLabel: string;
}

export interface ChatThread {
  threadId: string;
  userAId: number;
  userBId: number;
}

export interface ChatThreadRepository {
  getThreadByPublicId(threadId: string): Promise<ChatThread | null>;
}

export interface BlockStatusRepository {
  getBlockStatus(
    userId: number,
    otherUserId: number
  ): Promise<{
    blockedBySelf: boolean;
    blockedByFriend: boolean;
    blockedSelfAt: string | null;
    blockedFriendAt: string | null;
  }>;
}

export type AuthorizedThreadResolution =
  | { ok: true; thread: ChatThread }
  | { ok: false; reason: "thread_missing" | "forbidden" };

export type ChatTargetResolution =
  | {
      ok: true;
      thread: ChatThread | null;
      targetUserId: number;
    }
  | {
      ok: false;
      reason:
        "forbidden" | "target_missing" | "self_target" | "thread_mismatch";
    };

export interface ChatActionContext {
  userId: number;
  targetUserId: number;
  thread: ChatThread | null;
}

export interface ChatThreadOperations extends ChatThreadRepository {
  findThreadByParticipants(
    userId: number,
    targetUserId: number
  ): Promise<ChatThread | null>;
  getOrCreateThread(userId: number, targetUserId: number): Promise<ChatThread>;
}

export interface FriendRelationRepository {
  hasAcceptedFriendship(userId: number, targetUserId: number): Promise<boolean>;
}
