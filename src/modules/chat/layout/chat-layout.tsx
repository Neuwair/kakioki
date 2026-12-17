"use client";
import { KAKIOKI_CONFIG } from "@/config/kakioki-config";
import { useAuth } from "@/modules/auth/context/auth-provider";
import { ChatActionButtons } from "@/modules/chat/interface/chat-friend-buttons";
import { ChatComposer } from "@/modules/interface/chat-composer";
import { MessageList } from "@/modules/interface/message-list";
import { ImageModal } from "@/modules/chat/interface/message-bubble-media";
import { NukeConfirmDialog } from "@/modules/chat/components/dialog-confirm-nuke";
import { useChat } from "@/modules/chat/hooks/use-chat";
import { useChatActions } from "@/modules/chat/hooks/use-chat-actions";
import { FriendManagerHeader } from "@/modules/interface/friend-manager";
import { UserInfoHeader } from "@/modules/interface/header";
import { ChatWelcome } from "@/modules/interface/welcome";
import { ChatUserHeader } from "@/modules/chat/interface/chat-friend-header";
import type { FriendListEntry } from "@/types/types-user";
import { useCallback, useEffect, useMemo, useState } from "react";

export const ChatLayout: React.FC = () => {
  const { user } = useAuth();
  const [selectedFriend, setSelectedFriend] = useState<FriendListEntry | null>(
    null
  );
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [isUserPreviewVisible, setIsUserPreviewVisible] = useState(false);
  const [showInputBounce, setShowInputBounce] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  const handleCloseChat = useCallback(() => {
    setSelectedFriend(null);
    setIsUserPreviewVisible(false);
    setShowInputBounce(false);
  }, []);

  const {
    messages,
    isLoading,
    isSending,
    isBlocked,
    blockState,
    error: chatError,
    sendMessage,
    retryMessage,
    markAsRead,
    blockFriend,
    unblockFriend,
    removeFriend,
    nukeMessages
  } = useChat({ friend: selectedFriend });

  const {
    isUpdatingBlock,
    isRemovingFriend,
    isNukingMessages,
    isNukeDialogOpen,
    chatAlert,
    chatAlertAnimation,
    handleToggleBlock,
    handleRemoveFriend,
    handleNukeMessages,
    executeNukeMessages,
    closeNukeDialog
  } = useChatActions({
    selectedFriend,
    blockState,
    chatError,
    blockFriend,
    unblockFriend,
    removeFriend,
    nukeMessages,
    setSendError,
    onRemoved: handleCloseChat
  });

  const handleSelectFriend = useCallback((entry: FriendListEntry) => {
    setSelectedFriend(entry);
    setIsUserPreviewVisible(false);
    setShowInputBounce(true);
    window.setTimeout(
      () => setShowInputBounce(false),
      KAKIOKI_CONFIG.ui.inputBounceDurationMs
    );
  }, []);

  const handleRetryMessage = useCallback(
    async (clientMessageId: string) => {
      const result = await retryMessage(clientMessageId);
      if (!result.success) {
        setSendError(result.error || "Failed to resend message");
      }
    },
    [retryMessage]
  );

  const blockBanner = useMemo(() => {
    if (!selectedFriend) {
      return null;
    }
    if (blockState.blockedByFriend) {
      return "This user has blocked you";
    }
    if (blockState.blockedBySelf) {
      return "You blocked this conversation";
    }
    return null;
  }, [blockState.blockedByFriend, blockState.blockedBySelf, selectedFriend]);

  const previewImageUrls = useMemo(
    () =>
      messages.flatMap((message) =>
        (message.media ?? [])
          .filter((item) => item.type === "image" && item.source.trim() !== "")
          .map((item) => item.source)
      ),
    [messages]
  );

  const canSend = selectedFriend !== null && !isBlocked;

  let friendLatestMessageAt = NaN;
  if (selectedFriend) {
    for (let index = messages.length - 1; index >= 0; index -= 1) {
      if (messages[index].senderId === selectedFriend.user.id) {
        friendLatestMessageAt = Date.parse(messages[index].createdAt);
        break;
      }
    }
  }

  useEffect(() => {
    if (!Number.isFinite(friendLatestMessageAt)) {
      return;
    }
    const remainingMs =
      friendLatestMessageAt + KAKIOKI_CONFIG.presence.staleTtlMs - Date.now();
    if (remainingMs <= 0) {
      return;
    }
    const timeout = setTimeout(() => {
      setNow(Date.now());
    }, remainingMs);
    return () => clearTimeout(timeout);
  }, [friendLatestMessageAt]);

  const hasRecentlySentMessage =
    now > 0 &&
    Number.isFinite(friendLatestMessageAt) &&
    now - friendLatestMessageAt <= KAKIOKI_CONFIG.presence.staleTtlMs;

  const actionButtons = selectedFriend ? (
    <ChatActionButtons
      blockState={blockState}
      isUpdatingBlock={isUpdatingBlock}
      isRemovingFriend={isRemovingFriend}
      isNukingMessages={isNukingMessages}
      isUserPreviewVisible={isUserPreviewVisible}
      onToggleBlock={handleToggleBlock}
      onRemoveFriend={handleRemoveFriend}
      onNukeMessages={handleNukeMessages}
      onToggleUserPreview={() => setIsUserPreviewVisible((prev) => !prev)}
    />
  ) : null;

  const userHeader = (
    <ChatUserHeader
      selectedFriend={selectedFriend?.user ?? null}
      showPreview={isUserPreviewVisible}
      onClose={handleCloseChat}
      actions={actionButtons}
      hasRecentlySentMessage={hasRecentlySentMessage}
      blockedByFriend={blockState.blockedByFriend}
    />
  );

  return (
    <div className="flex h-full min-h-0 flex-col gap-4 p-4">
      {selectedImage && selectedImage.trim() !== "" ? (
        <ImageModal
          imageUrl={selectedImage}
          imageUrls={previewImageUrls}
          onChangeImage={setSelectedImage}
          onClose={() => setSelectedImage(null)}
        />
      ) : null}

      <UserInfoHeader />
      <FriendManagerHeader
        onSelectFriend={handleSelectFriend}
        isCollapsed={!!selectedFriend}
      />

      {userHeader}

      {selectedFriend && (
        <>
          <NukeConfirmDialog
            isOpen={isNukeDialogOpen}
            onCancel={closeNukeDialog}
            onConfirm={executeNukeMessages}
          />

          {blockBanner ? (
            <div
              role="status"
              aria-live="polite"
              className="alert-error-globe bounce-in-alert-globe"
            >
              {blockBanner}
            </div>
          ) : null}
          {chatAlert ? (
            <div
              role="alert"
              aria-live="assertive"
              className={
                "alert-error-globe bounce-in-alert-globe" +
                (chatAlertAnimation === "bounce-in"
                  ? "animate-alert-bounce-in"
                  : chatAlertAnimation === "bounce-out"
                    ? "animate-alert-bounce-out"
                    : "")
              }
            >
              {chatAlert}
            </div>
          ) : null}

          <MessageList
            key={`message-list-${selectedFriend.user.id}`}
            messages={messages}
            selectedFriend={selectedFriend}
            userId={user?.id}
            isLoading={isLoading}
            markAsRead={markAsRead}
            onRetry={handleRetryMessage}
            onMediaPreview={setSelectedImage}
          />

          <ChatComposer
            key={`chat-composer-${selectedFriend.user.id}`}
            selectedFriend={selectedFriend}
            canSend={canSend}
            blockState={blockState}
            isSending={isSending}
            sendError={sendError}
            sendMessage={sendMessage}
            onSendError={setSendError}
            showInputBounce={showInputBounce}
            className="glass"
          />
        </>
      )}

      {!selectedFriend && <ChatWelcome />}
    </div>
  );
};
