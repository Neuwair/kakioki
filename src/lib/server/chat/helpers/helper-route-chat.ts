import { requireAuthenticatedUser } from "@/lib/server/auth/server-auth";
import {
  resolveAuthorizedChatThread,
  resolveChatTarget
} from "@/lib/server/chat/resolve-chat-target";
import type {
  ChatActionContext,
  ChatThread,
  ChatThreadOperations,
  ChatThreadRepository,
  BlockStatusRepository,
  FriendRelationRepository
} from "@/types/types-chat";
import { NextRequest, NextResponse } from "next/server";

async function getChatActionContext(
  request: NextRequest,
  messageRepository: ChatThreadRepository,
  selfTargetError: string
): Promise<Response | ChatActionContext> {
  const user = await requireAuthenticatedUser(request);
  if (user instanceof Response) {
    return user;
  }

  let payload: { threadId?: string | null; targetUserId?: unknown };
  try {
    const body: unknown = await request.json();
    payload =
      body && typeof body === "object"
        ? (body as { threadId?: string | null; targetUserId?: unknown })
        : {};
  } catch {
    return NextResponse.json(
      { success: false, error: "Invalid JSON payload" },
      { status: 400 }
    );
  }

  const resolution = await resolveChatTarget(
    {
      userId: user.id,
      threadId: payload.threadId,
      targetUserId: payload.targetUserId
    },
    messageRepository
  );
  if (!resolution.ok) {
    const error =
      resolution.reason === "forbidden"
        ? "Forbidden"
        : resolution.reason === "target_missing"
          ? "Target user missing"
          : resolution.reason === "thread_mismatch"
            ? "Thread and target user mismatch"
            : selfTargetError;
    return NextResponse.json(
      { success: false, error },
      { status: resolution.reason === "forbidden" ? 403 : 400 }
    );
  }

  return { userId: user.id, ...resolution };
}

export function createChatActionHandler(
  messageRepository: ChatThreadRepository,
  selfTargetError: string,
  action: (context: ChatActionContext) => Promise<Response>
): (request: NextRequest) => Promise<Response> {
  return async (request) => {
    const context = await getChatActionContext(
      request,
      messageRepository,
      selfTargetError
    );
    if (context instanceof Response) {
      return context;
    }
    return action(context);
  };
}

export function createAcceptedFriendChatActionHandler(
  messageRepository: ChatThreadRepository,
  friendRepository: FriendRelationRepository,
  action: (context: ChatActionContext) => Promise<Response>
): (request: NextRequest) => Promise<Response> {
  return createChatActionHandler(
    messageRepository,
    "Invalid target",
    async (context) => {
      const friendshipError = await requireAcceptedChatFriendship(
        friendRepository,
        context.userId,
        context.targetUserId
      );
      if (friendshipError) {
        return friendshipError;
      }
      return action(context);
    }
  );
}

export async function getChatThreadForUser(
  threadId: string,
  userId: number,
  messageRepository: ChatThreadRepository
): Promise<ChatThread | Response> {
  const resolution = await resolveAuthorizedChatThread(
    threadId,
    userId,
    messageRepository
  );
  if (!resolution.ok) {
    return NextResponse.json(
      {
        success: false,
        error:
          resolution.reason === "thread_missing"
            ? "Thread not found"
            : "Forbidden"
      },
      { status: resolution.reason === "thread_missing" ? 404 : 403 }
    );
  }
  return resolution.thread;
}

async function requireAcceptedChatFriendship(
  friendRepository: FriendRelationRepository,
  userId: number,
  targetUserId: number
): Promise<Response | null> {
  const isFriend = await friendRepository.hasAcceptedFriendship(
    userId,
    targetUserId
  );
  if (isFriend) {
    return null;
  }
  return NextResponse.json(
    { success: false, error: "Users are not friends" },
    { status: 400 }
  );
}

export async function findOrCreateChatThread(
  messageRepository: ChatThreadOperations,
  userId: number,
  targetUserId: number,
  thread: ChatThread | null,
  createIfMissing: boolean
): Promise<ChatThread | null> {
  if (thread) {
    return thread;
  }
  const existingThread = await messageRepository.findThreadByParticipants(
    userId,
    targetUserId
  );
  if (existingThread || !createIfMissing) {
    return existingThread;
  }
  return messageRepository.getOrCreateThread(userId, targetUserId);
}

export async function requireNotBlocked(
  blockRepository: BlockStatusRepository,
  userId: number,
  targetUserId: number
): Promise<Response | null> {
  const blockStatus = await blockRepository.getBlockStatus(
    userId,
    targetUserId
  );
  if (blockStatus.blockedBySelf || blockStatus.blockedByFriend) {
    return NextResponse.json(
      { success: false, error: "Messaging is blocked" },
      { status: 403 }
    );
  }
  return null;
}
