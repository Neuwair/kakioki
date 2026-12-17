"use client";

import {
  handleBouncePressKeyDown,
  handleBouncePressPointerDown
} from "@/lib/client/ui/bounce-press";
import { useFriendProfile } from "@/modules/friends/hooks/use-friend-profile";
import type { ChatUserHeaderProps } from "@/types/types-user";
import { faTimes } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import React from "react";
import { FriendProfilePreview } from "./chat-friend-biography";
import { UserAvatar } from "../../interface/avatar-design";
import { UserPresenceStatus } from "../../interface/status";

export const ChatUserHeader: React.FC<ChatUserHeaderProps> = ({
  selectedFriend,
  showPreview = false,
  onClose,
  actions = null,
  hasRecentlySentMessage = false,
  blockedByFriend = false
}) => {
  const resolved = useFriendProfile(selectedFriend, blockedByFriend);

  if (!selectedFriend || !resolved) {
    return null;
  }

  return (
    <div className="glass flex flex-col">
      <div className="flex flex-col gap-4 sm:flex-row">
        <div className="flex flex-row gap-4">
          <div className="flex flex-row gap-4">
            <div className="flex items-center justify-center">
              <UserAvatar
                avatarUrl={blockedByFriend ? undefined : resolved.avatarUrl}
                username={selectedFriend.username}
                size={64}
                blockedByFriend={blockedByFriend}
              />
            </div>

            <div className="flex flex-col gap-2">
              <h3 className="flex flex-2 items-center font-bold text-neutral-50">
                {selectedFriend.username}
              </h3>

              <UserPresenceStatus
                userId={selectedFriend.id}
                className="flex flex-1 items-center"
                hasRecentlySentMessage={
                  hasRecentlySentMessage && !blockedByFriend
                }
                blockedByFriend={blockedByFriend}
              />
            </div>
          </div>
        </div>

        <div className="flex flex-1 justify-end">
          <div className="flex w-full flex-row flex-wrap items-center justify-between gap-0 sm:justify-end sm:gap-4">
            {actions}

            <button
              type="button"
              onClick={onClose}
              onPointerDown={handleBouncePressPointerDown}
              onKeyDown={handleBouncePressKeyDown}
              aria-label="Close conversation"
              className="btn-special btn"
            >
              <FontAwesomeIcon aria-hidden="true" icon={faTimes} />
            </button>
          </div>
        </div>
      </div>

      <FriendProfilePreview
        username={resolved.username}
        avatarUrl={blockedByFriend ? undefined : resolved.avatarUrl}
        userId={resolved.userId}
        bio={resolved.bio}
        showPreview={showPreview}
        blockedByFriend={blockedByFriend}
      />
    </div>
  );
};
