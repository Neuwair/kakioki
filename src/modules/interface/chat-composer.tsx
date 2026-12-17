"use client";
import { KAKIOKI_CONFIG } from "@/config/kakioki-config";
import { EmojiPicker } from "@/modules/chat/components/chat-emoji-picker";
import { MessageInput } from "@/modules/interface/chat-composer-input";
import { MediaPreviewGrid } from "@/modules/chat/interface/message-bubble-media";
import { useInputLinkPreviews } from "@/modules/chat/utils/link/use-link-previews";
import {
  handleMediaSelectInput,
  removeMediaPreview as removeMediaPreviewHelper
} from "@/modules/media/services/media-handler";
import type { MediaPreview } from "@/types/types-media";
import type { ChatComposerProps } from "@/types/types-message";
import { useCallback, useEffect, useRef, useState } from "react";

export const ChatComposer: React.FC<ChatComposerProps> = ({
  selectedFriend,
  canSend,
  blockState,
  isSending,
  sendError,
  sendMessage,
  onSendError,
  showInputBounce,
  className = ""
}) => {
  const [messageInput, setMessageInput] = useState("");
  const [mediaPreviews, setMediaPreviews] = useState<MediaPreview[]>([]);
  const [isEmojiPickerOpen, setIsEmojiPickerOpen] = useState(false);
  const [showLimitMessage, setShowLimitMessage] = useState(false);
  const [isLimitMessageAnimatingOut, setIsLimitMessageAnimatingOut] =
    useState(false);
  const emojiButtonRef = useRef<HTMLButtonElement | null>(null);

  const mediaPreviewsRef = useRef<MediaPreview[]>([]);

  useEffect(() => {
    mediaPreviewsRef.current = mediaPreviews;
  }, [mediaPreviews]);

  const {
    linkPreviews,
    isLoading: isLinkPreviewLoading,
    error: linkPreviewError,
    updateText: updateLinkPreviewText,
    dismissPreview: dismissLinkPreview,
    clearPreviews: clearLinkPreviews
  } = useInputLinkPreviews();

  const cleanupMediaPreviews = useCallback(() => {
    setMediaPreviews((prev) => {
      prev.forEach((preview) => URL.revokeObjectURL(preview.previewUrl));
      return [];
    });
  }, []);

  useEffect(() => {
    return () => {
      mediaPreviewsRef.current.forEach((preview) =>
        URL.revokeObjectURL(preview.previewUrl)
      );
    };
  }, []);

  const handleMessageInputChange = useCallback(
    (next: string) => {
      setMessageInput(next);
      updateLinkPreviewText(next);
    },
    [updateLinkPreviewText]
  );

  const resetComposerState = useCallback(() => {
    setMessageInput("");
    clearLinkPreviews();
  }, [clearLinkPreviews]);

  const handleMediaSelect = useCallback(
    async (event: React.ChangeEvent<HTMLInputElement>) => {
      const inputElement = event.target;
      const files = Array.from(event.target.files || []);
      if (mediaPreviews.length + files.length > 4) {
        setShowLimitMessage(true);
        setIsLimitMessageAnimatingOut(false);
        setTimeout(() => {
          setIsLimitMessageAnimatingOut(true);
          setTimeout(() => {
            setShowLimitMessage(false);
            setIsLimitMessageAnimatingOut(false);
          }, KAKIOKI_CONFIG.ui.mediaLimitAnimationDurationMs);
        }, KAKIOKI_CONFIG.ui.mediaLimitVisibleDurationMs);
        if (inputElement) {
          inputElement.value = "";
        }
        return;
      }
      setShowLimitMessage(false);
      try {
        await handleMediaSelectInput(event, mediaPreviews, setMediaPreviews);
      } finally {
        if (inputElement) {
          inputElement.value = "";
        }
      }
    },
    [mediaPreviews]
  );

  const handleRemoveMediaPreview = useCallback(
    (index: number) => {
      removeMediaPreviewHelper(index, mediaPreviews, (next) =>
        setMediaPreviews(next)
      );
    },
    [mediaPreviews]
  );

  const handleSendMessage = useCallback(async () => {
    if (!selectedFriend) {
      return;
    }
    const trimmed = messageInput.trim();
    const hasMedia = mediaPreviews.length > 0;
    const hasPreviews = linkPreviews.length > 0;
    if (!hasMedia && !hasPreviews && !trimmed) {
      return;
    }
    const metadata = hasPreviews
      ? {
          previews: linkPreviews.map((preview) => ({ ...preview })),
          links: linkPreviews.map((preview) => preview.url)
        }
      : undefined;
    const options =
      metadata || hasMedia
        ? {
            ...(metadata ? { metadata } : {}),
            ...(hasMedia ? { mediaPreviews } : {})
          }
        : undefined;
    onSendError(null);
    resetComposerState();
    if (hasMedia) {
      cleanupMediaPreviews();
    }
    const result = await sendMessage(trimmed, options);
    onSendError(
      result.success ? null : result.error || "Failed to send message"
    );
  }, [
    cleanupMediaPreviews,
    linkPreviews,
    mediaPreviews,
    messageInput,
    resetComposerState,
    selectedFriend,
    sendMessage,
    onSendError
  ]);

  return (
    <div
      className={
        "shrink-0 " + (showInputBounce ? "pop-up-globe" : "") + " " + className
      }
    >
      {selectedFriend ? (
        <div className="relative flex min-h-0 flex-col gap-4">
          {(showLimitMessage || isLimitMessageAnimatingOut) && (
            <div
              role="alert"
              aria-live="assertive"
              className={`flex cursor-default flex-row justify-center p-4 text-center align-middle text-red-100 ${
                isLimitMessageAnimatingOut ? "pop-down-globe" : "pop-up-globe"
              }`}
            >
              You can only attach up to 4 media files.
            </div>
          )}
          <MediaPreviewGrid
            mediaPreviews={mediaPreviews}
            onRemovePreview={handleRemoveMediaPreview}
          />
          <MessageInput
            value={messageInput}
            onChange={handleMessageInputChange}
            onSend={handleSendMessage}
            onMediaSelect={handleMediaSelect}
            onEmojiClick={() => setIsEmojiPickerOpen((prev) => !prev)}
            isSending={isSending}
            disabled={!canSend}
            linkPreviews={linkPreviews}
            linkPreviewLoading={isLinkPreviewLoading}
            linkPreviewError={linkPreviewError}
            onDismissPreview={dismissLinkPreview}
            emojiButtonRef={emojiButtonRef}
          />
          {sendError ? (
            <div
              role="alert"
              aria-live="assertive"
              className="mt-2 text-center text-sm text-red-200/80"
            >
              {sendError}
            </div>
          ) : null}
          {!canSend ? (
            <div
              role="status"
              aria-live="polite"
              className="animate-alert-bounce-in mt-2 bg-neutral-700/50 p-4 text-center text-sm text-red-200/80"
            >
              {blockState.blockedByFriend
                ? "You cannot message this user right now"
                : blockState.blockedBySelf
                  ? "Unblock the user to continue messaging"
                  : "Select a friend to start chatting"}
            </div>
          ) : null}
        </div>
      ) : null}
      <EmojiPicker
        isOpen={isEmojiPickerOpen}
        onEmojiSelect={(emoji) => {
          setMessageInput((prev) => {
            const next = prev + emoji.native;
            updateLinkPreviewText(next);
            return next;
          });
        }}
        onClickOutside={() => setIsEmojiPickerOpen(false)}
        triggerRef={emojiButtonRef}
      />
    </div>
  );
};
