import { MessageRepository, UserRepository } from "@/lib";
import {
  createChatActionHandler,
  findOrCreateChatThread
} from "@/lib/server/chat/helpers/helper-route-chat";
import {
  publishChatControl,
  publishFriendEvent
} from "@/lib/server/realtime/ably-server";
import { safePublish } from "@/lib/server/realtime/safe-publish";
import { NextResponse } from "next/server";

const messageRepository = new MessageRepository();
const userRepository = new UserRepository();

async function publishBlockEvents(
  thread: { threadId: string } | null,
  userId: number,
  targetUserId: number,
  controlType: "chat_block" | "chat_unblock",
  createdAt: string
): Promise<void> {
  if (thread) {
    await safePublish("chat control", async () => {
      await publishChatControl({
        type: controlType,
        threadId: thread.threadId,
        blockerId: userId,
        blockedId: targetUserId,
        createdAt
      });
    });
  }
  await safePublish("friend block updated", async () => {
    await publishFriendEvent({
      type: "friend_block_updated",
      blockerId: userId,
      blockedId: targetUserId,
      blocked: controlType === "chat_block",
      createdAt
    });
  });
}

export const blockChatUser = createChatActionHandler(
  messageRepository,
  "Cannot block yourself",
  async ({ userId, targetUserId, thread: initialThread }) => {
    const targetUser = await userRepository.findById(targetUserId);
    if (!targetUser) {
      return NextResponse.json(
        { success: false, error: "Target user missing" },
        { status: 404 }
      );
    }
    const thread = await findOrCreateChatThread(
      messageRepository,
      userId,
      targetUserId,
      initialThread,
      false
    );
    const inserted = await messageRepository.blockUser(userId, targetUserId);
    if (inserted) {
      const blockStatus = await messageRepository.getBlockStatus(
        userId,
        targetUserId
      );
      const createdAt = blockStatus.blockedSelfAt ?? new Date().toISOString();
      await publishBlockEvents(
        thread,
        userId,
        targetUserId,
        "chat_block",
        createdAt
      );
    }

    return NextResponse.json({
      success: true,
      threadId: thread?.threadId ?? null,
      blockerId: userId,
      blockedId: targetUserId,
      inserted
    });
  }
);

export const unblockChatUser = createChatActionHandler(
  messageRepository,
  "Invalid target",
  async ({ userId, targetUserId, thread: initialThread }) => {
    const thread = await findOrCreateChatThread(
      messageRepository,
      userId,
      targetUserId,
      initialThread,
      false
    );
    const removed = await messageRepository.unblockUser(userId, targetUserId);

    if (removed) {
      const createdAt = new Date().toISOString();
      await publishBlockEvents(
        thread,
        userId,
        targetUserId,
        "chat_unblock",
        createdAt
      );
    }

    return NextResponse.json({
      success: true,
      threadId: thread?.threadId ?? null,
      blockerId: userId,
      blockedId: targetUserId,
      removed
    });
  }
);
