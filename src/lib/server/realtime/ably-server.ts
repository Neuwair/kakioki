import { KAKIOKI_CONFIG } from "@/config/kakioki-config";
import {
  chatControlChannel,
  chatMessageChannel,
  chatStatusChannel,
  friendChannel,
  userChatNotificationChannel,
  userLifecycleChannel
} from "@/lib/events/event-realtime";
import { MessageRepository } from "@/lib/server/repositories/repo-message";
import { Rest } from "ably";
import { Buffer } from "node:buffer";
import "server-only";

import type {
  AccountLifecycleEvent,
  AblyCapabilityOp,
  ChatControlEvent,
  ChatMessageEvent,
  ChatNotificationEvent,
  ChatStatusEvent,
  FriendRealtimeEvent,
  FriendUserPayload
} from "@/types/types-ably";

const MAX_ABLY_PAYLOAD_BYTES = KAKIOKI_CONFIG.transport.maxAblyPayloadBytes;

const messageRepository = new MessageRepository();

function withoutAvatarUrl(user: FriendUserPayload): FriendUserPayload {
  const { avatar_url: strippedAvatarUrl, ...rest } = user;
  void strippedAvatarUrl;
  return rest;
}

type BlockStatus = Awaited<ReturnType<MessageRepository["getBlockStatus"]>>;

type ResolvedBlockStatus = {
  blockStatus: BlockStatus;
  lookupFailed: boolean;
};

const DEFAULT_BLOCK_STATUS = {
  blockedBySelf: false,
  blockedByFriend: false,
  blockedSelfAt: null,
  blockedFriendAt: null
};

async function resolveBlockStatus(
  viewerUserId: number,
  subjectUserId: number
): Promise<ResolvedBlockStatus> {
  if (viewerUserId === subjectUserId) {
    return {
      blockStatus: DEFAULT_BLOCK_STATUS,
      lookupFailed: false
    };
  }
  try {
    return {
      blockStatus: await messageRepository.getBlockStatus(
        viewerUserId,
        subjectUserId
      ),
      lookupFailed: false
    };
  } catch (error) {
    console.error(
      "Failed to resolve block status for avatar stripping:",
      error
    );
    return {
      blockStatus: DEFAULT_BLOCK_STATUS,
      lookupFailed: true
    };
  }
}

async function isViewerBlockedBy(
  viewerUserId: number,
  subjectUserId: number
): Promise<boolean> {
  if (viewerUserId === subjectUserId) {
    return false;
  }
  const { blockStatus, lookupFailed } = await resolveBlockStatus(
    viewerUserId,
    subjectUserId
  );
  return lookupFailed || blockStatus.blockedByFriend;
}

async function friendEventForRecipient(
  event: FriendRealtimeEvent,
  recipientUserId: number
): Promise<FriendRealtimeEvent> {
  if (
    event.type === "friend_request_sent" ||
    event.type === "friend_request_accepted"
  ) {
    const isFromRecipient = event.request.from_id === recipientUserId;
    const isToRecipient = event.request.to_id === recipientUserId;
    if (!isFromRecipient && !isToRecipient) {
      return event;
    }
    const otherUserId = isFromRecipient
      ? event.request.to_id
      : event.request.from_id;
    const { blockStatus, lookupFailed } = await resolveBlockStatus(
      recipientUserId,
      otherUserId
    );
    const shouldStripAvatar = lookupFailed || blockStatus.blockedByFriend;

    if (event.type === "friend_request_accepted") {
      const recipientFlags = lookupFailed
        ? {
            blockedBySelf: false,
            blockedByFriend: false,
            blockCreatedAt: null
          }
        : {
            blockedBySelf: blockStatus.blockedBySelf,
            blockedByFriend: blockStatus.blockedByFriend,
            blockCreatedAt: blockStatus.blockedBySelf
              ? blockStatus.blockedSelfAt
              : blockStatus.blockedFriendAt
          };
      if (!shouldStripAvatar) {
        return { ...event, ...recipientFlags };
      }
      return isFromRecipient
        ? {
            ...event,
            ...recipientFlags,
            toUser: withoutAvatarUrl(event.toUser)
          }
        : {
            ...event,
            ...recipientFlags,
            fromUser: withoutAvatarUrl(event.fromUser)
          };
    }

    if (!shouldStripAvatar) {
      return event;
    }
    return isFromRecipient
      ? { ...event, toUser: withoutAvatarUrl(event.toUser) }
      : { ...event, fromUser: withoutAvatarUrl(event.fromUser) };
  }

  if (event.type === "friend_profile_updated") {
    if (await isViewerBlockedBy(recipientUserId, event.user.id)) {
      return { ...event, user: withoutAvatarUrl(event.user) };
    }
  }

  return event;
}

function approximatePayloadSize(data: unknown): number {
  try {
    const json = JSON.stringify(data);
    return Buffer.byteLength(json, "utf8");
  } catch {
    return Number.MAX_SAFE_INTEGER;
  }
}

function trimChatMessageEvent(event: ChatMessageEvent): ChatMessageEvent {
  const baseEvent: ChatMessageEvent = {
    ...event,
    hasFullMetadata: event.hasFullMetadata ?? true
  };
  if (approximatePayloadSize(baseEvent) <= MAX_ABLY_PAYLOAD_BYTES) {
    return baseEvent;
  }

  const trimmedMetadata = { ...(event.metadata ?? {}) };
  if (trimmedMetadata.media && trimmedMetadata.media.length > 0) {
    trimmedMetadata.media = [];
  }

  const trimmedEvent: ChatMessageEvent = {
    ...event,
    metadata: trimmedMetadata,
    hasFullMetadata: false
  };

  if (approximatePayloadSize(trimmedEvent) <= MAX_ABLY_PAYLOAD_BYTES) {
    return trimmedEvent;
  }

  const minimalEvent: ChatMessageEvent = {
    ...event,
    metadata: {},
    hasFullMetadata: false
  };

  return minimalEvent;
}

export class MissingAblyKeyError extends Error {
  constructor() {
    super("Ably API key is not configured");
    this.name = "MissingAblyKeyError";
  }
}

let restClient: Rest | null = null;

function getApiKey(): string {
  const key = process.env.ABLY_API_KEY ?? process.env.ABLY_SECRET_KEY;
  if (!key) {
    throw new MissingAblyKeyError();
  }
  return key;
}

export function getAblyRest(): Rest {
  if (!restClient) {
    restClient = new Rest({ key: getApiKey() });
  }
  return restClient;
}

export function buildAblyCapability(
  userId: number,
  threadIds: string[]
): {
  [key: string]: AblyCapabilityOp[];
} {
  const capability: Record<string, AblyCapabilityOp[]> = {
    [`user:chat:${userId}`]: ["subscribe"],
    [`user:${userId}:friends`]: ["subscribe"],
    [`user:lifecycle:${userId}`]: ["subscribe"],
    "app:presence": ["subscribe", "presence", "publish"]
  };
  for (const threadId of threadIds) {
    capability[chatMessageChannel(threadId)] = ["subscribe"];
    capability[chatStatusChannel(threadId)] = ["subscribe"];
    capability[chatControlChannel(threadId)] = ["subscribe"];
  }
  return capability;
}

export async function publishFriendEvent(
  event: FriendRealtimeEvent
): Promise<void> {
  const recipients = new Set<number>();
  if (event.type === "friend_request_cancelled") {
    recipients.add(event.fromUserId);
    recipients.add(event.toUserId);
  } else if (event.type === "friend_removed") {
    recipients.add(event.initiatorId);
    recipients.add(event.targetId);
  } else if (event.type === "friend_profile_updated") {
    recipients.add(event.user.id);
  } else if (event.type === "friend_block_updated") {
    recipients.add(event.blockedId);
  } else {
    recipients.add(event.request.from_id);
    recipients.add(event.request.to_id);
  }

  await publishToFriendChannels(event, Array.from(recipients));
}

async function publishToFriendChannels(
  event: FriendRealtimeEvent,
  recipientIds: number[]
): Promise<void> {
  const rest = getAblyRest();
  const publishTasks = recipientIds.map(async (recipientUserId) => {
    const recipientEvent = await friendEventForRecipient(
      event,
      recipientUserId
    );
    await rest.channels
      .get(friendChannel(recipientUserId))
      .publish(recipientEvent.type, recipientEvent);
  });

  await Promise.all(publishTasks);
}

export async function publishFriendProfileUpdated(
  recipientUserIds: number[],
  user: FriendUserPayload
): Promise<void> {
  if (recipientUserIds.length === 0) {
    return;
  }

  const event: FriendRealtimeEvent = {
    type: "friend_profile_updated",
    user
  };

  await publishToFriendChannels(event, recipientUserIds);
}

export async function publishChatNotification(
  recipientUserId: number,
  event: ChatNotificationEvent
): Promise<void> {
  const rest = getAblyRest();
  await rest.channels
    .get(userChatNotificationChannel(recipientUserId))
    .publish(event.type, event);
}

export async function publishChatMessage(
  event: ChatMessageEvent
): Promise<void> {
  const rest = getAblyRest();
  const payload = trimChatMessageEvent(event);
  await rest.channels
    .get(chatMessageChannel(payload.threadId))
    .publish(payload.type, payload);
}

export async function publishChatStatus(event: ChatStatusEvent): Promise<void> {
  const rest = getAblyRest();
  await rest.channels
    .get(chatStatusChannel(event.threadId))
    .publish(event.type, event);
}

export async function publishChatControl(
  event: ChatControlEvent
): Promise<void> {
  const rest = getAblyRest();
  await rest.channels
    .get(chatControlChannel(event.threadId))
    .publish(event.type, event);
}

export async function publishAccountDeletionEvent(
  userId: number
): Promise<void> {
  const rest = getAblyRest();
  const channel = rest.channels.get(userLifecycleChannel(userId));

  await channel.publish("account_deleted", {
    type: "account_deleted",
    userId,
    deletedAt: new Date().toISOString()
  } satisfies AccountLifecycleEvent);
}
