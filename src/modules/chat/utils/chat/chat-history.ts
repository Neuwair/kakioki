import { KAKIOKI_CONFIG } from "@/config/kakioki-config";
import { getAuthHeaders } from "@/modules/auth/helpers/helper-auth";
import { decryptRecord } from "@/modules/chat/utils/chat/chat-encryption";
import { sortMessages } from "@/modules/chat/utils/message/utils-message";
import type { LoadHistoryDeps } from "@/types/types-chat";
import type { EncryptedMessageRecord } from "@/types/types-media";

export async function loadChatHistory(
  targetThreadId: string,
  deps: LoadHistoryDeps
): Promise<void> {
  const {
    friend,
    loadSequenceRef,
    activeFriendIdRef,
    activeThreadIdRef,
    historyDecryptAbortRef,
    ensureSharedKey,
    setIsThreadPreparing,
    setIsLoading,
    setMessages,
    setHasMore,
    setThreadId,
    setBlockState,
    setError
  } = deps;

  const currentFriend = friend;
  if (!currentFriend) {
    return;
  }
  const requestFriendId = currentFriend.user.id;
  if (!requestFriendId) {
    return;
  }
  const requestId = loadSequenceRef.current + 1;
  loadSequenceRef.current = requestId;
  let expectedThreadId = targetThreadId;
  const isStale = () =>
    loadSequenceRef.current !== requestId ||
    activeFriendIdRef.current !== requestFriendId ||
    (activeThreadIdRef.current !== null &&
      activeThreadIdRef.current !== expectedThreadId);
  const aborter = new AbortController();
  historyDecryptAbortRef.current?.abort();
  historyDecryptAbortRef.current = aborter;
  setIsThreadPreparing(true);
  setIsLoading(true);
  try {
    const response = await fetch(`/api/chat/${targetThreadId}`, {
      headers: {
        ...getAuthHeaders()
      }
    });
    const responseData = await response.json().catch(() => ({}));
    if (aborter.signal.aborted || isStale()) {
      return;
    }
    if (!response.ok) {
      throw new Error(
        (responseData as { error?: string })?.error ||
          `Failed to load chat (${response.status})`
      );
    }
    const data = responseData;
    const encryptedMessages = (data?.messages ??
      []) as EncryptedMessageRecord[];
    const sharedKey = await ensureSharedKey();
    if (aborter.signal.aborted || isStale()) {
      return;
    }
    const decryptedMessages = await Promise.all(
      encryptedMessages.map((record) => decryptRecord(record, sharedKey))
    );
    if (aborter.signal.aborted || isStale()) {
      return;
    }
    setMessages(sortMessages(decryptedMessages));
    setHasMore(
      encryptedMessages.length >= KAKIOKI_CONFIG.messages.loadHistoryCount
    );
    const nextThreadId =
      (data?.thread?.threadId as string | undefined) ?? targetThreadId;
    expectedThreadId = nextThreadId ?? targetThreadId;
    if (aborter.signal.aborted || isStale()) {
      return;
    }
    setThreadId(nextThreadId);
    if (data?.thread?.block) {
      if (aborter.signal.aborted || isStale()) {
        return;
      }
      setBlockState({
        blockedBySelf: !!data.thread.block.blockedBySelf,
        blockedByFriend: !!data.thread.block.blockedByOther,
        createdAt: data.thread.block.createdAt ?? null
      });
    }
  } catch (fetchError) {
    console.error("Chat history fetch error:", fetchError);
    if (!aborter.signal.aborted && !isStale()) {
      setError("Unable to load conversation");
    }
  } finally {
    if (historyDecryptAbortRef.current === aborter) {
      historyDecryptAbortRef.current = null;
    }
    if (!aborter.signal.aborted && !isStale()) {
      setIsLoading(false);
      setIsThreadPreparing(false);
    }
  }
}
