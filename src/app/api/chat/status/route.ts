import { NextRequest, NextResponse } from "next/server";
import { requireAuthenticatedUser } from "@/lib/server/auth/server-auth";
import { MessageRepository } from "@/lib";
import {
  getChatThreadForUser,
  requireNotBlocked
} from "@/lib/server/chat/helpers/helper-route-chat";
import { publishChatStatus } from "@/lib/server/realtime/ably-server";
import type {
  MessageStatusMetadata,
  EncryptedMessageRecord
} from "@/types/types-media";

const messageRepository = new MessageRepository();

type StatusPayload = {
  threadId: string;
  messageIds: string[];
  status: MessageStatusMetadata;
};

export async function POST(request: NextRequest) {
  const user = await requireAuthenticatedUser(request);
  if (user instanceof Response) {
    return user;
  }

  let payload: StatusPayload;
  try {
    payload = (await request.json()) as StatusPayload;
  } catch {
    return NextResponse.json(
      { success: false, error: "Invalid JSON payload" },
      { status: 400 }
    );
  }

  if (
    !payload?.threadId ||
    !Array.isArray(payload.messageIds) ||
    payload.messageIds.length === 0
  ) {
    return NextResponse.json(
      { success: false, error: "Invalid payload" },
      { status: 400 }
    );
  }

  const thread = await getChatThreadForUser(
    payload.threadId,
    user.id,
    messageRepository
  );
  if (thread instanceof Response) {
    return thread;
  }

  const otherUserId =
    thread.userAId === user.id ? thread.userBId : thread.userAId;
  const blockError = await requireNotBlocked(
    messageRepository,
    user.id,
    otherUserId
  );
  if (blockError) {
    return blockError;
  }

  const records: EncryptedMessageRecord[] = [];
  const limit = Math.min(payload.messageIds.length, 50);
  const timestamp = new Date().toISOString();
  for (const messageId of payload.messageIds.slice(0, limit)) {
    if (typeof messageId !== "string" || messageId.trim().length === 0) {
      continue;
    }
    const record = await messageRepository.getMessageByClientId(
      payload.threadId,
      messageId
    );
    if (!record) {
      continue;
    }
    if (record.fromId !== user.id && record.toId !== user.id) {
      continue;
    }
    const requestedDelivery = payload.status?.delivery;
    if (requestedDelivery !== "delivered" && requestedDelivery !== "read") {
      continue;
    }
    if (record.toId !== user.id) {
      continue;
    }

    const currentDelivery = record.statusMetadata?.delivery;
    if (requestedDelivery === "delivered") {
      if (currentDelivery === "delivered" || currentDelivery === "read") {
        continue;
      }
    } else if (requestedDelivery === "read") {
      if (currentDelivery === "read") {
        continue;
      }
    }

    const statusUpdate: MessageStatusMetadata = { delivery: requestedDelivery };
    if (requestedDelivery === "delivered") {
      statusUpdate.deliveredAt = timestamp;
    } else if (requestedDelivery === "read") {
      statusUpdate.readAt = timestamp;
      if (!record.statusMetadata?.deliveredAt) {
        statusUpdate.deliveredAt = timestamp;
      }
    }
    const updated = await messageRepository.updateMessageStatusByClientId(
      messageId,
      statusUpdate
    );
    if (!updated) {
      continue;
    }
    records.push(updated);
    await publishChatStatus({
      type: "chat_status",
      threadId: payload.threadId,
      clientMessageId: updated.clientMessageId,
      actorId: user.id,
      status: updated.statusMetadata,
      createdAt: updated.createdAt
    });
  }

  return NextResponse.json({
    success: true,
    updated: records
  });
}
