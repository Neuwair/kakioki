"use client";

import { SafeImage } from "@/modules/chat/interface/message-bubble-media";
import { AvatarUploadModal } from "@/modules/media/interface/upload-avatar";
import type { User } from "@/types/types-media";
import type { PresenceStatus } from "@/types/types-user";
import { useCallback, useState } from "react";
import { ProfileStatusIndicator } from "./profile-card-status-loader";

export function ProfileHeader({
  user,
  presence
}: {
  user: User | null;
  presence: { status: PresenceStatus; isReady: boolean };
}) {
  const [isAvatarModalOpen, setIsAvatarModalOpen] = useState(false);
  const openAvatarModal = useCallback(() => setIsAvatarModalOpen(true), []);
  const closeAvatarModal = useCallback(() => setIsAvatarModalOpen(false), []);

  return (
    <>
      <div className="flex flex-row gap-4">
        <div className="flex items-center justify-center align-middle">
          <button
            type="button"
            className="avatar flex h-20 w-20 cursor-pointer items-center justify-center overflow-hidden"
            onClick={openAvatarModal}
            aria-label="Change avatar"
          >
            {user?.avatarUrl ? (
              <div className="relative h-full w-full">
                <SafeImage
                  src={user.avatarUrl}
                  alt="User Avatar"
                  fill
                  sizes="48px"
                  className="object-cover"
                />
              </div>
            ) : (
              "Avatar"
            )}
          </button>
        </div>
        <div className="flex min-w-0 flex-1 flex-col justify-center">
          <div className="global-font flex h-full cursor-default items-center">
            {user?.username || "Your Username"}
          </div>
          <ProfileStatusIndicator presence={presence} />
          <div className="global-font flex h-full items-center text-white/35">
            {user?.userId ? `ID: ${user.userId}` : "Your ID"}
          </div>
        </div>
      </div>
      <AvatarUploadModal
        isOpen={isAvatarModalOpen}
        onClose={closeAvatarModal}
      />
    </>
  );
}
