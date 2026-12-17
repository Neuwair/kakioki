import type {
  AuthorizedThreadResolution,
  ChatTargetResolution,
  ChatThread,
  ChatThreadRepository
} from "@/types/types-chat";

export async function resolveAuthorizedChatThread(
  threadId: string,
  userId: number,
  messageRepository: ChatThreadRepository
): Promise<AuthorizedThreadResolution> {
  const thread = await messageRepository.getThreadByPublicId(threadId);
  if (!thread) {
    return { ok: false, reason: "thread_missing" };
  }
  if (thread.userAId !== userId && thread.userBId !== userId) {
    return { ok: false, reason: "forbidden" };
  }
  return { ok: true, thread };
}

export async function resolveChatTarget(
  input: {
    userId: number;
    threadId?: string | null;
    targetUserId?: unknown;
  },
  messageRepository: ChatThreadRepository
): Promise<ChatTargetResolution> {
  let targetUserId =
    typeof input.targetUserId === "number" ? input.targetUserId : null;
  const threadResolution = input.threadId
    ? await resolveAuthorizedChatThread(
        input.threadId,
        input.userId,
        messageRepository
      )
    : null;
  if (
    threadResolution &&
    !threadResolution.ok &&
    threadResolution.reason === "forbidden"
  ) {
    return { ok: false, reason: "forbidden" };
  }
  const thread = threadResolution?.ok ? threadResolution.thread : null;

  if (!targetUserId && thread) {
    targetUserId =
      thread.userAId === input.userId ? thread.userBId : thread.userAId;
  }

  if (thread && typeof input.targetUserId === "number") {
    const targetInThread =
      thread.userAId === input.targetUserId ||
      thread.userBId === input.targetUserId;
    if (!targetInThread) {
      return { ok: false, reason: "thread_mismatch" };
    }
  }

  if (!targetUserId) {
    return { ok: false, reason: "target_missing" };
  }

  if (targetUserId === input.userId) {
    return { ok: false, reason: "self_target" };
  }

  return { ok: true, thread, targetUserId };
}
