"use client";
import {
  handleBouncePressKeyDown,
  handleBouncePressPointerDown
} from "@/lib/client/ui/bounce-press";
import type {
  ActionButtonProps,
  ChatActionButtonsProps
} from "@/types/types-chat";
import {
  faBan,
  faEye,
  faRadiation,
  faUserMinus,
  faUserSlash
} from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import React from "react";

const ActionButton: React.FC<ActionButtonProps> = ({
  onClick,
  disabled,
  ariaLabel,
  title,
  icon,
  className,
  loading = false
}) => (
  <button
    type="button"
    onClick={onClick}
    onPointerDown={handleBouncePressPointerDown}
    onKeyDown={handleBouncePressKeyDown}
    disabled={disabled}
    aria-label={ariaLabel}
    title={title}
    className={` ${className} ${
      disabled ? "cursor-not-allowed opacity-40" : ""
    }`}
  >
    {loading ? (
      <span
        aria-hidden="true"
        className="loading-spinner h-4 w-4 animate-spin"
      />
    ) : (
      icon
    )}
  </button>
);

export const ChatActionButtons: React.FC<ChatActionButtonsProps> = ({
  blockState,
  isUpdatingBlock,
  isRemovingFriend,
  isNukingMessages,
  isUserPreviewVisible,
  onToggleBlock,
  onRemoveFriend,
  onNukeMessages,
  onToggleUserPreview
}) => (
  <>
    <ActionButton
      onClick={onToggleBlock}
      disabled={isUpdatingBlock}
      ariaLabel={blockState.blockedBySelf ? "Unblock user" : "Block user"}
      title=""
      icon={
        <FontAwesomeIcon
          aria-hidden="true"
          icon={blockState.blockedBySelf ? faUserSlash : faBan}
        />
      }
      className={`btn-cancel btn ${
        blockState.blockedBySelf
          ? "bg-red-400 hover:bg-red-800"
          : "bg-white/4 hover:bg-red-800"
      }`}
      loading={isUpdatingBlock}
    />

    <ActionButton
      onClick={onRemoveFriend}
      disabled={isRemovingFriend}
      ariaLabel="Remove friend"
      title=""
      icon={<FontAwesomeIcon aria-hidden="true" icon={faUserMinus} />}
      className="btn-cancel btn"
      loading={isRemovingFriend}
    />

    <ActionButton
      onClick={onNukeMessages}
      disabled={isNukingMessages}
      ariaLabel="Delete all conversation messages"
      title=""
      icon={<FontAwesomeIcon aria-hidden="true" icon={faRadiation} />}
      className="btn-cancel btn"
      loading={isNukingMessages}
    />

    <ActionButton
      onClick={onToggleUserPreview}
      disabled={false}
      ariaLabel={
        isUserPreviewVisible ? "Hide user preview" : "Show user preview"
      }
      title=""
      icon={<FontAwesomeIcon aria-hidden="true" icon={faEye} />}
      className="btn-accept btn"
    />
  </>
);
