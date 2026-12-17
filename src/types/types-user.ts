export interface DbUser {
  id: number;
  user_id: string;
  email: string;
  username: string;
  password_hash?: string;
  auth_salt?: string | null;
  avatar_url?: string;
  bio?: string;
  public_key?: string;
  secret_key_encrypted?: string;
  is_verified?: boolean;
  verification_token?: string;
  is_default?: boolean;
  last_seen_at?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface TokenIdentity {
  id: number;
  userId: string;
}

export interface AuthenticatedUser extends TokenIdentity {
  sessionId: string;
}

export interface User {
  id: number;
  userId: string;
  email: string;
  username: string;
  avatarUrl?: string;
  bio?: string;
  publicKey?: string;
  secretKeyEncrypted?: string;
  authSalt?: string;
  keyVersion?: 1 | 2;
}

export interface CreateUserData {
  user_id: string;
  email: string;
  username: string;
  password_hash: string;
  auth_salt?: string | null;
  public_key?: string | null;
  secret_key_encrypted?: string | null;
  avatar_url?: string;
  bio?: string;
  verification_token?: string;
  is_default?: boolean;
}

export interface UpdateUserData {
  email?: string;
  username?: string;
  avatar_url?: string;
  bio?: string;
  is_verified?: boolean;
  verification_token?: string;
  password_hash?: string;
  auth_salt?: string | null;
  public_key?: string | null;
  secret_key_encrypted?: string | null;
}

export type FriendRequestStatus = "pending" | "accepted";

export interface FriendRequestRecord {
  id: number;
  from_id: number;
  to_id: number;
  status: FriendRequestStatus;
  created_at?: string;
  updated_at?: string;
}

export type FriendUser = Pick<
  DbUser,
  "id" | "user_id" | "username" | "avatar_url" | "bio" | "public_key"
>;

export interface FriendSearchResult extends Pick<
  FriendUser,
  "id" | "user_id" | "username" | "avatar_url"
> {
  is_default?: boolean;
  friendship_status?: FriendRequestStatus;
  friendship_id?: number;
  requester_id?: number;
  addressee_id?: number;
}

export interface FriendSummaryEntry {
  user: FriendUser;
  request: FriendRequestRecord;
  threadPublicId?: string | null;
  threadInternalId?: number | null;
  blockedBySelf?: boolean;
  blockedSelfAt?: string | null;
  blockedByFriend?: boolean;
  blockedFriendAt?: string | null;
}

export interface FriendSummary {
  friends: FriendSummaryEntry[];
  incoming: FriendSummaryEntry[];
  outgoing: FriendSummaryEntry[];
}

export type FriendRelationshipStatus =
  "none" | "incoming" | "outgoing" | "friends";

export interface FriendSearchItem {
  id: number;
  userId: string;
  username: string;
  avatarUrl?: string;
  isDefault: boolean;
  status: FriendRelationshipStatus;
  requestId: number | null;
  requesterId: number | null;
  addresseeId: number | null;
}

export interface FriendListUser {
  id: number;
  userId: string;
  username: string;
  avatarUrl?: string;
  bio?: string;
  publicKey?: string;
}

export interface FriendListEntry {
  user: FriendListUser;
  request: FriendRequestRecord;
  threadId?: string | null;
  blockedBySelf?: boolean;
  blockedByFriend?: boolean;
  blockCreatedAt?: string | null;
}

export interface FriendSummaryResponse {
  success: boolean;
  friends: FriendSummaryEntry[];
  incoming: FriendSummaryEntry[];
  outgoing: FriendSummaryEntry[];
  error?: string;
}

export interface FriendRelationshipsSummary {
  friends: FriendListEntry[];
  incoming: FriendListEntry[];
  outgoing: FriendListEntry[];
}

export interface FriendRelationshipAcceptResponse {
  request?: FriendRequestRecord;
}

export interface FriendSearchDropdownProps {
  query: string;
  results: FriendSearchItem[];
  isSearching: boolean;
  error: string | null;
  requestingIds: Set<number>;
  cancelingIds: Set<number>;
  acceptingIds: Set<number>;
  onAdd: (userId: number) => void;
  onCancel: (userId: number) => void;
  onAccept: (userId: number) => void;
}

export interface FriendSearchHeaderProps {
  onDefaultUserAdded?: () => void | Promise<void>;
}

export interface FriendSearchResponse {
  results: Array<{
    id: number;
    userId: string;
    username: string;
    avatarUrl?: string;
    isDefault?: boolean;
    status: FriendRelationshipStatus;
    requestId: number | null;
    requesterId: number | null;
    addresseeId: number | null;
  }>;
}

import type { PresenceMessage } from "ably";

export type PresenceStatus = "online" | "away" | "offline";

export type PresencePayload = {
  status: PresenceStatus;
  updatedAt: number;
  isPermanent?: boolean;
};

export type PresenceResult = {
  status: PresenceStatus;
  isReady: boolean;
  isPermanent?: boolean;
};

export type PresenceChannel = {
  attach: () => Promise<unknown>;
  detach: () => Promise<unknown>;
  presence: {
    get: () => Promise<PresenceMessage[]>;
    subscribe: (listener: (message: PresenceMessage) => void) => unknown;
    unsubscribe: (listener: (message: PresenceMessage) => void) => void;
  };
};

export interface SelectedFriendPreview {
  id: number;
  username: string;
  avatarUrl?: string | null;
  userId?: string;
  bio?: string | null;
}

export interface FriendProfile {
  id: number;
  userId: string;
  username: string;
  avatarUrl?: string | null;
  bio?: string | null;
}

export interface FriendProfileResponse {
  success?: boolean;
  friend?: FriendProfile;
  error?: string;
}

export interface ResolvedFriendPreview {
  username: string;
  avatarUrl?: string | null;
  userId: string;
  bio: string;
}

export interface ChatUserHeaderProps {
  selectedFriend?: SelectedFriendPreview | null;
  showPreview?: boolean;
  onClose?: () => void;
  actions?: React.ReactNode;
  hasRecentlySentMessage?: boolean;
  blockedByFriend?: boolean;
}

export type AvatarSize = 48 | 64 | 80;

export interface UserAvatarProps {
  avatarUrl?: string | null;
  username: string;
  size?: AvatarSize;
  className?: string;
  fill?: boolean;
  blockedByFriend?: boolean;
}

export interface FriendProfilePreviewProps {
  username: string;
  avatarUrl?: string | null;
  userId: string;
  bio: string;
  showPreview: boolean;
  blockedByFriend?: boolean;
}

export type PresencePresentation = {
  label: string;
  labelColor: string;
  dotColor: string;
  haloColor: string;
  dotAnimation: string;
  haloAnimation: string;
};

export interface UserPresenceStatusProps {
  userId: number | null;
  className?: string;
  textClassName?: string;
  hasRecentlySentMessage?: boolean;
  blockedByFriend?: boolean;
}

export interface FriendItemProps {
  friend: {
    id: number;
    username: string;
    avatarUrl?: string;
  };
  onClick?: () => void;
  blockedByFriend?: boolean;
}

export interface FriendListHeaderProps {
  friends: FriendListEntry[];
  isLoading: boolean;
  onSelect?: (friend: FriendListEntry) => void;
}

export type FriendScrollListProps = Pick<
  FriendListHeaderProps,
  "friends" | "onSelect"
>;

export interface FriendRequestsHeaderProps {
  incoming: FriendListEntry[];
  outgoing: FriendListEntry[];
  acceptingIds: Set<number>;
  cancelingIds: Set<number>;
  decliningIds: Set<number>;
  onAccept: (fromUserId: number) => void;
  onDecline: (fromUserId: number) => void;
  onCancel: (toUserId: number) => void;
}

export interface IncomingRequestRowProps {
  entry: FriendListEntry;
  isAccepting: boolean;
  isDeclining: boolean;
  onAccept: (fromUserId: number) => void;
  onDecline: (fromUserId: number) => void;
}

export interface OutgoingRequestRowProps {
  entry: FriendListEntry;
  isCanceling: boolean;
  onCancel: (toUserId: number) => void;
}

export interface UseHorizontalWheelScrollReturn {
  scrollRef: React.RefObject<HTMLDivElement | null>;
}

export type DarkModePreference = "dark" | "light" | null;
