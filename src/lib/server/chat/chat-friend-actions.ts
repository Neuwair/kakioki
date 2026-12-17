import { FriendRepository, MessageRepository } from "@/lib";
import {
  createAcceptedFriendChatActionHandler,
  findOrCreateChatThread
} from "@/lib/server/chat/helpers/helper-route-chat";
import type { ChatActionContext } from "@/types/types-chat";
import {
  publishChatControl,
  publishFriendEvent
} from "@/lib/server/realtime/ably-server";
import { NextResponse } from "next/server";

const friendRepository = new FriendRepository();
const messageRepository = new MessageRepository();

function createFriendActionHandler(
  action: (context: ChatActionContext) => Promise<Response>
) {
  return createAcceptedFriendChatActionHandler(
    messageRepository,
    friendRepository,
    action
  );
}

export const nukeChatMessages = createFriendActionHandler(
  async ({ userId, targetUserId, thread: initialThread }) => {
    const thread = await findOrCreateChatThread(
      messageRepository,
      userId,
      targetUserId,
      initialThread,
      false
    );
    if (!thread) {
      return NextResponse.json(
        { success: false, error: "Thread not found" },
        { status: 404 }
      );
    }

    const deleted = await messageRepository.deleteMessagesByThreadPublicId(
      thread.threadId
    );

    await publishChatControl({
      type: "chat_cleared",
      threadId: thread.threadId,
      initiatorId: userId,
      targetId: targetUserId,
      createdAt: new Date().toISOString()
    });

    return NextResponse.json({
      success: true,
      deleted,
      threadId: thread.threadId,
      targetUserId
    });
  }
);

export const removeChatFriend = createFriendActionHandler(
  async ({ userId, targetUserId, thread: initialThread }) => {
    const friendshipRemoved = await friendRepository.removeFriendship(
      userId,
      targetUserId
    );

    const thread = await findOrCreateChatThread(
      messageRepository,
      userId,
      targetUserId,
      initialThread,
      true
    );

    let removedThread = false;
    if (thread) {
      removedThread = await messageRepository.deleteThreadByPublicId(
        thread.threadId
      );
    }

    if (thread) {
      await publishChatControl({
        type: "chat_removed",
        threadId: thread.threadId,
        initiatorId: userId,
        targetId: targetUserId,
        createdAt: new Date().toISOString()
      });
    }

    await publishFriendEvent({
      type: "friend_removed",
      initiatorId: userId,
      targetId: targetUserId
    });

    return NextResponse.json({
      success: true,
      removedFriendship: friendshipRemoved,
      removedThread,
      targetUserId,
      threadId: thread?.threadId ?? null
    });
  }
);
