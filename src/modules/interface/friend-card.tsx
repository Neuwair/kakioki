"use client";

import type { FriendItemProps } from "@/types/types-user";
import React from "react";
import { UserAvatar } from "./avatar-design";
import { UserPresenceStatus } from "./status";

export const FriendItem: React.FC<FriendItemProps> = ({
  friend,
  onClick,
  blockedByFriend = false
}) => {
  return (
    <div
      role="button"
      className="group grow-hover relative flex h-40 w-30 shrink-0 cursor-pointer flex-col justify-center p-4"
      onClick={onClick}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onClick?.();
        }
      }}
      tabIndex={0}
    >
      <div className="flex flex-col">
        <div className="flex w-full justify-center">
          <UserAvatar
            avatarUrl={blockedByFriend ? undefined : friend.avatarUrl}
            username={friend.username}
            size={64}
            blockedByFriend={blockedByFriend}
          />
        </div>
        <span className="global-font flex cursor-pointer justify-center p-2">
          {friend.username}
        </span>
        <UserPresenceStatus
          userId={friend.id}
          className="global-font flex cursor-pointer justify-center"
          textClassName=""
          blockedByFriend={blockedByFriend}
        />
      </div>
    </div>
  );
};
