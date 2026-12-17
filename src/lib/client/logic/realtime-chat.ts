import { KAKIOKI_CONFIG } from "@/config/kakioki-config";
import {
  chatControlChannel,
  chatMessageChannel,
  chatStatusChannel
} from "@/lib/events/event-realtime";
import type {
  AblyChannel,
  AblyMessage,
  ChatControlState,
  ChatRealtimeParams,
  FetchEncryptedMessage
} from "@/types/types-ably";
import {
  getRealtimeClient,
  ignoreRealtimeCloseError,
  reauthorizeRealtimeClient
} from "./realtime-ably";
import {
  createControlHandler,
  createMessageHandler,
  createStatusHandler
} from "../handler/handler-realtime-chat";

export function initialiseChatRealtime({
  threadId,
  friend,
  userId,
  ensureSharedKey,
  fetchEncryptedMessage,
  updateBlockState,
  resetState,
  setThreadId,
  setError,
  setMessages,
  realtimeDecryptAbortRef,
  historyDecryptAbortRef
}: ChatRealtimeParams): () => void {
  let isActive = true;
  const clearErrorTimer: { current: ReturnType<typeof setTimeout> | null } = {
    current: null
  };
  let retryTimer: ReturnType<typeof setTimeout> | null = null;
  const subscriptions: Array<{
    channel: AblyChannel;
    listener: (message: AblyMessage) => void;
  }> = [];

  const scheduleRetry = () => {
    if (!isActive || retryTimer) {
      return;
    }
    retryTimer = setTimeout(() => {
      retryTimer = null;
      void subscribe();
    }, KAKIOKI_CONFIG.transport.realtimeRetryDelayMs);
  };

  async function subscribe(): Promise<void> {
    try {
      const client = await getRealtimeClient();
      if (!isActive) {
        return;
      }
      await reauthorizeRealtimeClient();
      if (!isActive) {
        return;
      }
      const messageChannel = client.channels.get(
        chatMessageChannel(threadId)
      ) as unknown as AblyChannel;
      const statusChannel = client.channels.get(
        chatStatusChannel(threadId)
      ) as unknown as AblyChannel;
      const controlChannel = client.channels.get(
        chatControlChannel(threadId)
      ) as unknown as AblyChannel;

      const handleMessage = createMessageHandler({
        threadId,
        userId,
        friend,
        ensureSharedKey,
        fetchEncryptedMessage,
        setMessages,
        realtimeDecryptAbortRef,
        isActive: () => isActive
      });

      const handleStatus = createStatusHandler({ threadId, setMessages });

      const handleControl = createControlHandler({
        threadId,
        userId,
        friend,
        updateBlockState,
        resetState,
        setThreadId,
        setError,
        setMessages,
        clearErrorTimer
      });

      ignoreRealtimeCloseError(messageChannel.subscribe(handleMessage));
      ignoreRealtimeCloseError(statusChannel.subscribe(handleStatus));
      ignoreRealtimeCloseError(controlChannel.subscribe(handleControl));
      subscriptions.push({
        channel: messageChannel,
        listener: handleMessage
      });
      subscriptions.push({ channel: statusChannel, listener: handleStatus });
      subscriptions.push({ channel: controlChannel, listener: handleControl });
    } catch (subscriptionError) {
      console.error("Realtime subscription error:", subscriptionError);
      scheduleRetry();
    }
  }

  void subscribe();

  return () => {
    isActive = false;
    if (clearErrorTimer.current) {
      clearTimeout(clearErrorTimer.current);
      clearErrorTimer.current = null;
    }
    if (retryTimer) {
      clearTimeout(retryTimer);
      retryTimer = null;
    }
    historyDecryptAbortRef.current?.abort();
    historyDecryptAbortRef.current = null;
    realtimeDecryptAbortRef.current?.abort();
    realtimeDecryptAbortRef.current = null;
    subscriptions.forEach(({ channel, listener }) => {
      try {
        channel.unsubscribe(listener);
      } catch (unsubscribeError) {
        console.error("Realtime unsubscribe error:", unsubscribeError);
      }
    });
  };
}
