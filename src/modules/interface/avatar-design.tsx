"use client";

import { SafeImage } from "@/modules/chat/interface/message-bubble-media";
import type { AvatarSize, UserAvatarProps } from "@/types/types-user";
import { faUser } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import React from "react";

const SIZE_CLASSES: Record<AvatarSize, string> = {
  48: "w-12 h-12",
  64: "w-16 h-16",
  80: "w-20 h-20"
};

export const UserAvatar: React.FC<UserAvatarProps> = ({
  avatarUrl,
  username,
  size = 48,
  className = "",
  fill = false,
  blockedByFriend = false
}) => {
  const effectiveAvatarUrl = blockedByFriend ? undefined : avatarUrl;
  const sizeClass = fill ? "w-full h-full" : SIZE_CLASSES[size];
  const baseClass = fill
    ? "flex items-center justify-center rounded-full overflow-hidden"
    : "rounded-full bg-white/5 border border-white/20 overflow-hidden flex items-center justify-center";

  return (
    <div className={`${baseClass} ${sizeClass} ${className}`.trim()}>
      {effectiveAvatarUrl ? (
        <div className="relative h-full w-full">
          <SafeImage
            src={effectiveAvatarUrl}
            alt={`${username}'s avatar`}
            fill
            sizes={`${size}px`}
            className="object-cover"
          />
        </div>
      ) : (
        <FontAwesomeIcon
          icon={faUser}
          aria-hidden="true"
          className="text-lg text-neutral-50/70 sm:text-lg lg:text-2xl"
        />
      )}
    </div>
  );
};
