import { KAKIOKI_CONFIG } from "@/config/kakioki-config";
import type { MessageMetadata } from "@/types/types-media";
import type { ChatMessage, ChatMessageState } from "@/types/types-message";

export function cloneMetadata(metadata?: MessageMetadata): MessageMetadata {
  if (!metadata) {
    return {};
  }
  const cloned: MessageMetadata = { ...metadata };
  if (metadata.media) {
    cloned.media = metadata.media.map((item) => ({ ...item }));
  }
  if (metadata.links) {
    cloned.links = [...metadata.links];
  }
  if (metadata.previews) {
    cloned.previews = metadata.previews.map((entry) => ({ ...entry }));
  }
  if (metadata.extras) {
    cloned.extras = { ...metadata.extras };
  }
  return cloned;
}

function toTime(value: string): number {
  const time = Date.parse(value);
  return Number.isNaN(time) ? Number.POSITIVE_INFINITY : time;
}

function byCreatedAt(a: ChatMessage, b: ChatMessage): number {
  const aTime = toTime(a.createdAt);
  const bTime = toTime(b.createdAt);
  if (aTime === bTime) {
    return 0;
  }
  return aTime - bTime;
}

export function sortMessages(list: ChatMessage[]): ChatMessage[] {
  return list.toSorted(byCreatedAt);
}

export function mergeMessage(
  list: ChatMessage[],
  next: ChatMessage
): ChatMessage[] {
  const index = list.findIndex(
    (item) => item.clientMessageId === next.clientMessageId
  );
  if (index === -1) {
    const merged = [...list, next];
    const last = list.at(-1);
    if (last && byCreatedAt(last, next) > 0) {
      merged.sort(byCreatedAt);
    }
    return merged;
  }
  const prev = list[index];
  const updated = [...list];
  updated[index] = {
    ...prev,
    ...next,
    metadata: { ...prev.metadata, ...next.metadata },
    status: { ...prev.status, ...next.status },
    media: next.media ?? prev.media
  };
  if (prev.createdAt !== next.createdAt) {
    updated.sort(byCreatedAt);
  }
  return updated;
}

export function getMessageState(message: ChatMessage): ChatMessageState {
  const delivery = message.status.delivery;
  const deliveryToState = KAKIOKI_CONFIG.messages.deliveryToState;
  if (delivery && Object.hasOwn(deliveryToState, delivery)) {
    return deliveryToState[delivery as keyof typeof deliveryToState];
  }
  return deliveryToState.default;
}
