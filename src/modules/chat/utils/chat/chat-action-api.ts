import { getAuthHeaders } from "@/modules/auth/helpers/helper-auth";
import type {
  ChatActionDeps,
  ChatActionPayload,
  ChatActionResponse
} from "@/types/types-chat";
import type { EncryptedMessageRecord } from "@/types/types-media";

export async function postChatAction(
  endpoint: string,
  payload: ChatActionPayload,
  failureMessage: string
): Promise<ChatActionResponse> {
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      ...getAuthHeaders()
    },
    body: JSON.stringify(payload)
  });
  const data = (await response.json()) as ChatActionResponse | null;
  if (!response.ok || !data?.success) {
    throw new Error(data?.error || failureMessage);
  }
  return data;
}

export async function blockFriendAction(
  deps: ChatActionDeps
): Promise<boolean> {
  const { friend, threadId, setThreadId, updateBlockState } = deps;
  if (!friend) {
    return false;
  }
  try {
    const data = await postChatAction(
      "/api/chat/block",
      {
        threadId,
        targetUserId: friend.user.id
      },
      "Block failed"
    );
    if (data.threadId && data.threadId !== threadId) {
      setThreadId(data.threadId);
    }
    updateBlockState({
      blockedBySelf: true,
      createdAt: new Date().toISOString()
    });
    return true;
  } catch (blockError) {
    console.error("Block friend error:", blockError);
    return false;
  }
}

export async function unblockFriendAction(
  deps: ChatActionDeps
): Promise<boolean> {
  const { friend, threadId, setThreadId, updateBlockState } = deps;
  if (!friend) {
    return false;
  }
  try {
    const data = await postChatAction(
      "/api/chat/unblock",
      {
        threadId,
        targetUserId: friend.user.id
      },
      "Unblock failed"
    );
    if (data.threadId && data.threadId !== threadId) {
      setThreadId(data.threadId);
    }
    updateBlockState({ blockedBySelf: false, createdAt: null });
    return true;
  } catch (unblockError) {
    console.error("Unblock friend error:", unblockError);
    return false;
  }
}

export async function removeFriendAction(
  deps: ChatActionDeps
): Promise<boolean> {
  const { friend, threadId, setMessages } = deps;
  if (!friend) {
    return false;
  }
  try {
    await postChatAction(
      "/api/chat/remove",
      {
        threadId,
        targetUserId: friend.user.id
      },
      "Remove friend failed"
    );
    setMessages([]);
    return true;
  } catch (removeError) {
    console.error("Remove friend error:", removeError);
    return false;
  }
}

export async function fetchEncryptedMessage(
  targetThreadId: string,
  clientMessageId: string
): Promise<EncryptedMessageRecord | null> {
  try {
    const params = new URLSearchParams({
      threadId: targetThreadId,
      clientMessageId
    });
    const response = await fetch(`/api/chat/message?${params.toString()}`, {
      headers: {
        ...getAuthHeaders()
      }
    });
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      console.error("Encrypted message fetch failed", {
        status: response.status,
        error: (errorData as { error?: string })?.error
      });
      return null;
    }
    const data = await response.json().catch(() => ({}));
    return (
      (data as { message?: EncryptedMessageRecord | null })?.message ?? null
    );
  } catch (error) {
    console.error("Encrypted message fetch error", error);
    return null;
  }
}
