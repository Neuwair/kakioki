import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/server/auth/server-auth";
import { MessageRepository, FriendRepository } from "@/lib";
import { requireNotBlocked } from "@/lib/server/chat/helpers/helper-route-chat";
import {
  publishChatMessage,
  publishChatNotification
} from "@/lib/server/realtime/ably-server";
import { safePublish } from "@/lib/server/realtime/safe-publish";
import { DatabaseError } from "@/lib/server/database/db-initialize";
import type {
  MessageMetadata,
  MessageStatusMetadata
} from "@/types/types-media";

const messageRepository = new MessageRepository();
const friendRepository = new FriendRepository();

type SendPayload = {
  threadId?: string | null;
  toUserId: number;
  clientMessageId: string;
  ciphertext: string;
  nonce: string;
  metadata?: MessageMetadata | null;
  status?: MessageStatusMetadata | null;
};

export async function POST(request: NextRequest) {
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) {
    return authResult;
  }

  const { user } = authResult;
  let payload: SendPayload;
  try {
    payload = (await request.json()) as SendPayload;
  } catch {
    return NextResponse.json(
      { success: false, error: "Invalid JSON payload" },
      { status: 400 }
    );
  }

  if (
    !payload.toUserId ||
    !payload.clientMessageId ||
    !payload.ciphertext ||
    !payload.nonce
  ) {
    return NextResponse.json(
      { success: false, error: "Missing required fields" },
      { status: 400 }
    );
  }

  const targetUserId = Number(payload.toUserId);
  if (!Number.isFinite(targetUserId) || targetUserId <= 0) {
    return NextResponse.json(
      { success: false, error: "Invalid recipient" },
      { status: 400 }
    );
  }

  if (targetUserId === user.id) {
    return NextResponse.json(
      { success: false, error: "Cannot message yourself" },
      { status: 400 }
    );
  }

  let threadId = payload.threadId?.trim() || null;
  let thread = threadId
    ? await messageRepository.getThreadByPublicId(threadId)
    : null;
  const isNewThread = !thread;

  if (thread && thread.threadId !== threadId) {
    thread = null;
  }

  if (thread && thread.userAId !== user.id && thread.userBId !== user.id) {
    return NextResponse.json(
      { success: false, error: "Forbidden" },
      { status: 403 }
    );
  }

  if (!thread) {
    thread = await messageRepository.getOrCreateThread(user.id, targetUserId);
    threadId = thread.threadId;
  }

  const otherUserId =
    thread.userAId === user.id ? thread.userBId : thread.userAId;
  if (otherUserId !== targetUserId) {
    return NextResponse.json(
      { success: false, error: "Recipient mismatch" },
      { status: 400 }
    );
  }

  const isFriend = await friendRepository.hasAcceptedFriendship(
    user.id,
    otherUserId
  );

  if (!isFriend) {
    return NextResponse.json(
      { success: false, error: "Users are not friends" },
      { status: 403 }
    );
  }

  const blockError = await requireNotBlocked(
    messageRepository,
    user.id,
    otherUserId
  );
  if (blockError) {
    return blockError;
  }

  const nowIso = new Date().toISOString();
  const statusMetadata: MessageStatusMetadata = {
    delivery: "sent",
    sentAt: nowIso,
    ...((payload.status ?? {}) as MessageStatusMetadata)
  };

  const metadata: MessageMetadata | undefined = payload.metadata ?? undefined;

  let storedMessage;
  try {
    storedMessage = await messageRepository.storeEncryptedMessage({
      threadPublicId: thread.threadId,
      fromId: user.id,
      toId: otherUserId,
      clientMessageId: payload.clientMessageId,
      ciphertext: payload.ciphertext,
      nonce: payload.nonce,
      metadata,
      statusMetadata
    });
  } catch (error) {
    if (
      error instanceof DatabaseError &&
      error.message === "message_id_already_used"
    ) {
      return NextResponse.json(
        { success: false, error: "Message id already used" },
        { status: 409 }
      );
    }
    throw error;
  }

  await publishChatMessage({
    type: "chat_message",
    threadId: thread.threadId,
    clientMessageId: storedMessage.clientMessageId,
    fromId: user.id,
    toId: otherUserId,
    ciphertext: storedMessage.ciphertext,
    nonce: storedMessage.nonce,
    metadata: storedMessage.metadata,
    status: storedMessage.statusMetadata,
    createdAt: storedMessage.createdAt
  });

  if (isNewThread) {
    await safePublish("chat notification", async () => {
      await publishChatNotification(otherUserId, {
        type: "chat_thread_created",
        threadId: thread.threadId,
        fromId: user.id,
        createdAt: storedMessage.createdAt
      });
    });
  }

  return NextResponse.json({
    success: true,
    threadId: thread.threadId,
    message: storedMessage
  });
}
