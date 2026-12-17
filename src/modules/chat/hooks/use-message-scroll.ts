"use client";
import type { UseMessageScrollProps } from "@/types/types-message";
import type { UseMessageScrollReturn } from "@/types/types-message";
import { useCallback, useEffect, useRef, useState } from "react";

export function useMessageScroll({
  messages,
  selectedFriend,
  userId,
  markAsRead
}: UseMessageScrollProps): UseMessageScrollReturn {
  const containerRef = useRef<HTMLDivElement>(null);
  const [unseenCount, setUnseenCount] = useState(0);
  const [badgeVisible, setBadgeVisible] = useState(false);

  const acknowledgedMessagesRef = useRef<Set<string>>(new Set());
  const previousMessageCountRef = useRef(0);
  const lastBadgeMessageRef = useRef<string | null>(null);

  const clearUnseenBadge = useCallback(() => {
    lastBadgeMessageRef.current = null;
    setBadgeVisible(false);
    setUnseenCount(0);
  }, []);

  const scrollToBottom = useCallback(() => {
    const container = containerRef.current;
    if (container) {
      container.scrollTo({
        top: container.scrollHeight,
        behavior: "smooth"
      });
    }
    clearUnseenBadge();
  }, [clearUnseenBadge]);

  useEffect(() => {
    if (!selectedFriend) {
      previousMessageCountRef.current = 0;
      lastBadgeMessageRef.current = null;
      return;
    }
    const container = containerRef.current;
    if (!container) {
      return;
    }
    const previousCount = previousMessageCountRef.current;
    const nextCount = messages.length;
    if (nextCount === 0) {
      previousMessageCountRef.current = 0;
      lastBadgeMessageRef.current = null;
      window.setTimeout(clearUnseenBadge, 0);
      return;
    }
    if (nextCount <= previousCount) {
      previousMessageCountRef.current = nextCount;
      return;
    }
    const latestMessage = messages[messages.length - 1];
    const isInitialLoad = previousCount === 0;
    previousMessageCountRef.current = nextCount;
    const frame = window.requestAnimationFrame(() => {
      if (isInitialLoad) {
        container.scrollTop = container.scrollHeight;
        clearUnseenBadge();
        return;
      }
      const { scrollHeight, scrollTop, clientHeight } = container;
      const distanceFromBottom = Math.abs(
        scrollHeight - scrollTop - clientHeight
      );
      const isNearBottom = distanceFromBottom < 120;
      if (isNearBottom || latestMessage.senderId === userId) {
        container.scrollTo({ top: scrollHeight, behavior: "smooth" });
        clearUnseenBadge();
      } else if (latestMessage.senderId === selectedFriend.user.id) {
        if (lastBadgeMessageRef.current !== latestMessage.clientMessageId) {
          lastBadgeMessageRef.current = latestMessage.clientMessageId;
          setUnseenCount((count) => count + 1);
          setBadgeVisible(true);
        }
      }
    });
    return () => window.cancelAnimationFrame(frame);
  }, [messages, clearUnseenBadge, selectedFriend, userId]);

  useEffect(() => {
    if (!selectedFriend) {
      return;
    }
    const unreadIds = messages
      .filter(
        (message) =>
          message.senderId === selectedFriend.user.id &&
          message.state !== "read"
      )
      .map((message) => message.clientMessageId)
      .filter(
        (clientMessageId) =>
          !acknowledgedMessagesRef.current.has(clientMessageId)
      );
    if (unreadIds.length === 0) {
      return;
    }
    acknowledgedMessagesRef.current = new Set([
      ...acknowledgedMessagesRef.current,
      ...unreadIds
    ]);
    markAsRead(unreadIds);
  }, [markAsRead, messages, selectedFriend]);

  return {
    containerRef,
    unseenCount,
    badgeVisible,
    scrollToBottom,
    clearUnseenBadge
  };
}
