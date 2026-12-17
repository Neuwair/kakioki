"use client";
import { LinkPreview } from "@/modules/chat/components/link-preview-export-props";
import { TextWithLinks } from "@/modules/chat/utils/link/text-links";
import { isValidLinkPreview } from "@/modules/chat/utils/link/use-link-previews";
import { InlineVideoPlayer } from "@/modules/media/interface/video-player";
import type { MessageBubbleProps } from "@/types/types-message";
import {
  faCheck,
  faCheckDouble,
  faCircleExclamation,
  faClock,
  faDownload,
  faFile,
  faRotateRight
} from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import Image from "next/image";
import React, { useMemo } from "react";

const resolveMediaGridClass = (count: number): string => {
  if (count === 1) {
    return "media-preview-grid-1";
  }
  if (count === 2) {
    return "media-preview-grid-2";
  }
  if (count === 3) {
    return "media-preview-grid-3";
  }
  if (count >= 4) {
    return "media-preview-grid-4";
  }
  return "media-preview-grid-2";
};

const MessageBubbleComponent: React.FC<MessageBubbleProps> = ({
  message,
  isOwn,
  onRetry,
  onMediaPreview
}) => {
  const formattedTime = useMemo(() => {
    try {
      return new Intl.DateTimeFormat(undefined, {
        hour: "2-digit",
        minute: "2-digit",
        hour12: true
      }).format(new Date(message.createdAt));
    } catch {
      return message.createdAt;
    }
  }, [message.createdAt]);

  const bubbleAlignment = isOwn ? "justify-end" : "justify-start";
  const bubbleStyle = isOwn
    ? "bg-gradient-to-b from-[rgba(25,15,15,0.80)] via-[rgba(40,40,40,0.8)] to-[rgba(240,240,240,0.4)]"
    : "bg-gradient-to-b from-[rgba(25,25,25,0.80)] via-[rgba(40,40,40,0.8)] to-[rgba(140,140,140,0.4)]";
  const bubbleCorners = isOwn
    ? "rounded-[20px] rounded-br-none"
    : "rounded-[20px] rounded-bl-none";

  const statusIcon = useMemo(() => {
    if (!isOwn) {
      return null;
    }
    if (message.state === "error") {
      return faCircleExclamation;
    }
    if (message.state === "sending") {
      return faClock;
    }
    if (message.state === "read" || message.state === "delivered") {
      return faCheckDouble;
    }
    return faCheck;
  }, [isOwn, message.state]);

  const textContent = message.plaintext ?? "Encrypted message unavailable";
  const mediaItems = message.media ?? [];
  const linkPreviews = useMemo(() => {
    const previews = (message.metadata?.previews ?? []).filter(
      isValidLinkPreview
    );
    if (isOwn) {
      return previews;
    }
    const seen = new Set<string>();
    return previews
      .filter((preview) => {
        if (seen.has(preview.url)) {
          return false;
        }
        seen.add(preview.url);
        return true;
      })
      .map(({ image, ...rest }) => rest);
  }, [message.metadata?.previews, isOwn]);
  const showRetry = isOwn && message.state === "error" && onRetry;
  const statusColor = "font-message-time";
  const statusText =
    message.state === "error"
      ? "Failed to send"
      : message.state === "sending"
        ? "Sending"
        : message.state === "read"
          ? "Read"
          : message.state === "delivered"
            ? "Delivered"
            : "Sent";

  const handleFileDownload = (url: string, filename?: string) => {
    const link = document.createElement("a");
    link.href = url;
    link.download = filename || "download";
    link.target = "_blank";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className={`flex ${bubbleAlignment}`}>
      <div
        className={`relative max-w-[80%] ${
          mediaItems.length === 1 ? "xl:max-w-[50%]" : "xl:max-w-[40%]"
        }`}
      >
        <div
          className={`${bubbleStyle} ${bubbleCorners} relative overflow-hidden px-4 py-4 shadow-[0_2px_20px_rgba(0,0,0,0.45)]`}
        >
          <div className="pointer-events-none absolute inset-0">
            <div className="top-0.4 rounded-t-ui absolute right-1 left-1 h-16 bg-[linear-gradient(180deg,rgba(255,255,255,0.40)0%,rgba(255,255,255,0.20)42%,rgba(255,255,255,0.16)75%,rgba(255,255,255,0)100%)]" />
          </div>
          {mediaItems.length > 0 ? (
            <div className="relative z-10">
              <div
                className={`media-preview-grid media-preview-grid-message mx-auto ${resolveMediaGridClass(
                  mediaItems.length
                )}`}
              >
                {mediaItems.map((item, index) => {
                  const key = `${
                    item.digest ?? item.source ?? "media"
                  }-${index}`;
                  if (item.type === "image") {
                    const orientationClass =
                      mediaItems.length === 1
                        ? item.height && item.width && item.height > item.width
                          ? "media-preview-item-portrait"
                          : "media-preview-item-landscape"
                        : "";
                    return (
                      <div
                        key={key}
                        className={`media-preview-item group cursor-pointer ${orientationClass}`}
                      >
                        <button
                          type="button"
                          onClick={() => onMediaPreview?.(item.source)}
                          aria-label={`Open image ${item.name || "preview"}`}
                          className="relative block h-full w-full overflow-hidden text-xs transition-transform duration-200 hover:scale-[1.02] sm:text-sm"
                        >
                          <Image
                            src={item.source}
                            alt={item.name ?? "Encrypted image"}
                            width={item.width ?? 800}
                            height={item.height ?? 600}
                            className="h-full max-h-40 w-full object-cover sm:max-h-80"
                            sizes="(max-width: 768px) 70vw, 320px"
                            unoptimized
                          />
                        </button>
                      </div>
                    );
                  }
                  if (item.type === "video") {
                    return (
                      <div
                        key={key}
                        className="media-preview-item media-preview-item-video group cursor-pointer"
                      >
                        <div className="relative block h-full w-full overflow-hidden transition-transform duration-200 hover:scale-[1.02]">
                          <InlineVideoPlayer
                            source={item.source}
                            poster={item.thumbnail ?? undefined}
                            className="h-full max-h-120 w-full rounded-lg sm:max-h-136"
                            forceCompactControls={mediaItems.length > 1}
                          />
                        </div>
                      </div>
                    );
                  }
                  if (item.type === "file") {
                    return (
                      <div
                        key={key}
                        className="media-preview-item-music group cursor-default"
                      >
                        <div className="flex flex-col flex-wrap items-center rounded-lg border border-neutral-600/30 bg-white/20 transition-colors">
                          <div className="flex- flex min-w-0 flex-1 flex-wrap items-center gap-2.5 p-5">
                            <div className="flex shrink-0 items-center justify-center">
                              <FontAwesomeIcon
                                icon={faFile}
                                className="text-lg text-neutral-400 sm:text-sm"
                              />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="truncate text-sm font-medium text-neutral-200">
                                {item.name || "Document"}
                              </div>
                              {item.size && (
                                <div className="text-xs text-neutral-400">
                                  {(item.size / 1024 / 1024).toFixed(2)} MB
                                </div>
                              )}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              handleFileDownload(item.source, item.name)
                            }
                            aria-label={`Download ${item.name || "file"}`}
                            className="flex items-center justify-center rounded-lg p-5 text-xs text-neutral-50 sm:text-sm"
                            title="Download file"
                          >
                            <FontAwesomeIcon
                              icon={faDownload}
                              className="text-lg sm:text-sm"
                            />
                          </button>
                        </div>
                      </div>
                    );
                  }
                })}
              </div>
            </div>
          ) : null}

          <TextWithLinks
            text={textContent}
            maxUrlLength={35}
            className={
              message.plaintext ? "global-font z-10" : "global-font z-10 italic"
            }
          />

          {linkPreviews.length > 0 ? (
            <div className="relative z-10 mt-1 space-y-2">
              {linkPreviews.map((preview) => (
                <LinkPreview
                  key={preview.url}
                  preview={preview}
                  className="max-w-xs"
                />
              ))}
            </div>
          ) : null}

          <div
            className={`flex items-center justify-between gap-4 ${statusColor} relative z-10`}
          >
            <span className="cursor-default">{formattedTime}</span>

            <span aria-label={statusText} className="flex items-center gap-2">
              {statusIcon ? (
                <FontAwesomeIcon aria-hidden="true" icon={statusIcon} />
              ) : null}
              <span className="sr-only">{statusText}</span>

              {showRetry ? (
                <button
                  type="button"
                  onClick={() => onRetry?.(message.clientMessageId)}
                  aria-label="Retry sending message"
                  className="rounded bg-red-500/20 px-2 py-1 text-red-100 transition hover:bg-red-500/30"
                >
                  <FontAwesomeIcon
                    aria-hidden="true"
                    icon={faRotateRight}
                    className=""
                  />
                </button>
              ) : null}
            </span>
          </div>

          {message.error ? (
            <div
              role="alert"
              aria-live="assertive"
              className="relative z-10 text-red-400/90"
            >
              {message.error}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
};

export const MessageBubble = React.memo(MessageBubbleComponent);
MessageBubble.displayName = "MessageBubble";
