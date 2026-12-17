"use client";

import type { FriendProfilePreviewProps } from "@/types/types-user";
import React from "react";
import { UserAvatar } from "../../interface/avatar-design";

export const FriendProfilePreview: React.FC<FriendProfilePreviewProps> = ({
  username,
  avatarUrl,
  userId,
  bio,
  showPreview,
  blockedByFriend = false
}) => {
  return (
    <div
      aria-hidden={!showPreview}
      className={
        showPreview
          ? "pop-up-globe mt-4 flex flex-row-reverse items-center gap-4"
          : "pop-in-globe pointer-events-none flex max-h-0 flex-row-reverse items-center overflow-hidden opacity-0"
      }
    >
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-center">
          <UserAvatar
            avatarUrl={blockedByFriend ? undefined : avatarUrl}
            username={username}
            size={80}
            blockedByFriend={blockedByFriend}
          />
        </div>

        <div className="global-font flex flex-col">
          <div className="flex items-center justify-end py-2">{username}</div>

          <div className="flex items-center justify-end">ID: {userId}</div>
        </div>
      </div>

      <div className="flex min-w-0 flex-1">
        <div className="global-font flex w-full cursor-default items-center justify-center wrap-break-word whitespace-pre-wrap">
          {bio}
        </div>
      </div>
    </div>
  );
};
