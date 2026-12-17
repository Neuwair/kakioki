"use client";
import { ChatWelcome } from "@/modules/interface/welcome";
import { MessageBubble } from "@/modules/chat/interface/message-bubble";
import { useMessageScroll } from "@/modules/chat/hooks/use-message-scroll";
import type { MessageListProps } from "@/types/types-message";
import React from "react";

export const MessageList: React.FC<MessageListProps> = ({
  messages,
  selectedFriend,
  userId,
  isLoading,
  markAsRead,
  onRetry,
  onMediaPreview
}) => {
  const { containerRef, unseenCount, badgeVisible, scrollToBottom } =
    useMessageScroll({
      messages,
      selectedFriend,
      userId,
      markAsRead
    });

  const shouldShowNewMessageBadge = badgeVisible && unseenCount > 0;
  const badgeDisplayCount = unseenCount;

  return (
    <div
      ref={containerRef}
      role={selectedFriend ? "log" : undefined}
      aria-live={selectedFriend ? "polite" : undefined}
      aria-relevant={selectedFriend ? "additions text" : undefined}
      // aria-label={
      //   selectedFriend
      //     ? `Messages with ${selectedFriend.user.username}`
      //     : "Chat area"
      // }
      className={`chat-messages scrollbar-hide relative min-h-0 flex-1 space-y-4 overflow-y-auto bg-transparent ${
        !selectedFriend ? "flex items-center justify-center" : ""
      }`}
    >
      {!selectedFriend ? (
        <ChatWelcome />
      ) : isLoading && messages.length === 0 ? (
        <div
          role="status"
          aria-live="polite"
          className="text-center text-neutral-50/70"
        >
          <span
            aria-hidden="true"
            className="inline-block h-8 w-8 animate-spin rounded-full border-2 border-white border-t-transparent"
          />
          <span className="sr-only">Loading messages</span>
        </div>
      ) : messages.length === 0 ? (
        <div className="text-center text-xs text-neutral-50/70 sm:text-sm lg:text-2xl">
          No messages yet
        </div>
      ) : (
        messages.map((message) => (
          <MessageBubble
            key={message.clientMessageId}
            message={message}
            isOwn={message.senderId === userId}
            onRetry={onRetry}
            onMediaPreview={onMediaPreview}
          />
        ))
      )}
      {shouldShowNewMessageBadge ? (
        <div className="sticky right-0 bottom-0 left-0 z-20 flex justify-center rounded-lg">
          <button
            type="button"
            onClick={scrollToBottom}
            className="btn btn-accept bounce-in-alert-globe bounce-out-alert-globe animate-bounce"
            style={{
              backdropFilter: "blur(1rem)",
              WebkitBackdropFilter: "blur(1rem)"
            }}
          >
            {badgeDisplayCount} new message{badgeDisplayCount > 1 ? "s" : ""}
          </button>
        </div>
      ) : null}
    </div>
  );
};
