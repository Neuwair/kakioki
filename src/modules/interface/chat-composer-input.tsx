"use client";
import { KAKIOKI_CONFIG } from "@/config/kakioki-config";
import { InputLinkPreviewArea } from "@/modules/chat/components/link-preview-export-props";
import type { MessageInputProps } from "@/types/types-message";
import { faFaceSmile } from "@fortawesome/free-regular-svg-icons";
import {
  handleBouncePressKeyDown,
  handleBouncePressPointerDown
} from "@/lib/client/ui/bounce-press";
import { faPaperPlane, faPaperclip } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import React, { useEffect, useRef, useState } from "react";

export const MessageInput: React.FC<MessageInputProps> = ({
  value,
  onChange,
  onSend,
  isSending = false,
  disabled = false,
  onMediaSelect,
  onEmojiClick,
  linkPreviews = [],
  linkPreviewLoading = false,
  linkPreviewError = null,
  onDismissPreview,
  emojiButtonRef
}) => {
  const currentValue = value ?? "";
  const updateValue = onChange ?? (() => {});
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textAreaRef = useRef<HTMLTextAreaElement>(null);
  const [dragCounter, setDragCounter] = useState(0);
  const isDragging = dragCounter > 0;

  const resizeTextArea = (textArea: HTMLTextAreaElement | null) => {
    if (!textArea) return;
    textArea.style.height = "auto";
    const minHeight = 40;
    const maxHeight = 180;
    const newHeight = Math.min(
      Math.max(textArea.scrollHeight + 2, minHeight),
      maxHeight
    );
    textArea.style.height = `${newHeight}px`;
    textArea.style.overflowY =
      textArea.scrollHeight > maxHeight ? "auto" : "hidden";
  };

  useEffect(() => {
    resizeTextArea(textAreaRef.current);
  }, [currentValue]);

  const handleInputChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    updateValue(e.target.value);
    resizeTextArea(textAreaRef.current);
  };
  const dismissPreview = onDismissPreview ?? (() => {});

  const handleSendDecision = () => {
    if (typeof onSend === "function") {
      onSend();
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    setDragCounter((prev) => prev + 1);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setDragCounter((prev) => prev - 1);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragCounter(0);
    const files = Array.from(e.dataTransfer.files);
    const filteredFiles = files.filter((file) =>
      KAKIOKI_CONFIG.messages.acceptedInputTypes.some(
        (type) => file.type.startsWith(type) || file.type === type
      )
    );
    if (filteredFiles.length > 0) {
      const syntheticEvent = {
        target: { files: filteredFiles }
      } as unknown as React.ChangeEvent<HTMLInputElement>;
      onMediaSelect(syntheticEvent);
    }
  };

  return (
    <div className="shrink-0">
      <InputLinkPreviewArea
        linkPreviews={linkPreviews}
        isLoading={linkPreviewLoading}
        error={linkPreviewError}
        onDismissPreview={dismissPreview}
      />

      <div
        role="group"
        aria-label="Message composer"
        aria-busy={isSending}
        className={`flex items-center gap-4 transition-colors duration-200 ${
          isDragging ? "" : ""
        }`}
        onDragOver={handleDragOver}
        onDragEnter={handleDragEnter}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        <div className="hidden md:block">
          <button
            type="button"
            ref={emojiButtonRef}
            onClick={onEmojiClick}
            disabled={disabled}
            onPointerDown={handleBouncePressPointerDown}
            onKeyDown={handleBouncePressKeyDown}
            aria-label="Open emoji picker"
            className={
              "btn" + (disabled ? " cursor-not-allowed opacity-60" : "")
            }
          >
            <FontAwesomeIcon icon={faFaceSmile} />
          </button>
        </div>
        <textarea
          ref={textAreaRef}
          id="message-input"
          name="message"
          placeholder="Type a message..."
          value={currentValue}
          onChange={handleInputChange}
          onKeyDown={(e: React.KeyboardEvent<HTMLTextAreaElement>) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              handleSendDecision();
            }
          }}
          autoComplete="off"
          disabled={disabled}
          aria-disabled={disabled}
          aria-label="Message"
          rows={1}
          className={
            "scrollbar-hide rounded-ui global-font input h-12 flex-1 cursor-text resize-none overflow-y-auto px-4 py-4 leading-6" +
            (disabled ? " cursor-not-allowed opacity-40" : "")
          }
          style={{
            minHeight: KAKIOKI_CONFIG.messages.inputMinHeight,
            maxHeight: KAKIOKI_CONFIG.messages.inputMaxHeight
          }}
        />

        <div className="flex flex-row gap-4">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={disabled}
            aria-label="Attach files"
            onPointerDown={handleBouncePressPointerDown}
            onKeyDown={handleBouncePressKeyDown}
            className={
              "btn" + (disabled ? " cursor-not-allowed opacity-60" : "")
            }
          >
            <FontAwesomeIcon icon={faPaperclip} />
            <input
              ref={fileInputRef}
              type="file"
              id="media-file-input"
              name="mediaFiles"
              className="hidden"
              aria-label="Choose files to attach"
              accept="image/*,video/*,audio/*,.pdf,.doc,.docx,.txt"
              onChange={onMediaSelect}
              autoComplete="off"
              multiple
              max="4"
              disabled={disabled}
            />
          </button>
          <button
            type="button"
            onClick={() => handleSendDecision()}
            disabled={disabled || isSending}
            aria-label={isSending ? "Sending message" : "Send message"}
            onPointerDown={handleBouncePressPointerDown}
            onKeyDown={handleBouncePressKeyDown}
            className={
              "btn btn-special" +
              (disabled || isSending ? " cursor-not-allowed opacity-60" : "")
            }
          >
            <FontAwesomeIcon icon={faPaperPlane} />
          </button>
        </div>
      </div>
    </div>
  );
};
