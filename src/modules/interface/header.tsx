"use client";

import { useAuth } from "@/modules/auth/context/auth-provider";
import { AvatarUploadModal } from "@/modules/media/interface/upload-avatar";
import { faSignOutAlt } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import Link from "next/link";
import { useCallback, useState } from "react";
import { UserAvatar } from "./avatar-design";

export const UserInfoHeader: React.FC = () => {
  const { logout, user } = useAuth();
  const [isAvatarModalOpen, setIsAvatarModalOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const openAvatarModal = useCallback(() => setIsAvatarModalOpen(true), []);
  const closeAvatarModal = useCallback(() => setIsAvatarModalOpen(false), []);
  const handleLogout = useCallback(async () => {
    if (isLoggingOut) {
      return;
    }

    setIsLoggingOut(true);
    try {
      await logout();
    } catch {
      setIsLoggingOut(false);
    }
  }, [isLoggingOut, logout]);

  return (
    <>
      <div className="glass flex flex-wrap justify-between gap-4">
        <div>
          <Link
            href="/chat"
            className="font-title flex h-full items-center justify-center text-center"
          >
            KAKiOKi
          </Link>
        </div>

        <div className="flex flex-row gap-4 rounded-lg rounded-r-full rounded-bl-full border-2 border-white/8 bg-white/4 p-4">
          <div className="flex flex-col gap-2 p-4">
            <h3 className="global-font flex flex-1 items-center justify-start">
              {user ? user.username : "Your Username"}
            </h3>

            <div className="flex-1">
              <button
                type="button"
                onClick={handleLogout}
                disabled={isLoggingOut}
                aria-label={isLoggingOut ? "Logging out" : "Log out"}
                className="global-font flex h-full w-full cursor-pointer items-center justify-center border-none!"
              >
                <div className="flex items-center gap-2">
                  <FontAwesomeIcon
                    icon={faSignOutAlt}
                    aria-hidden="true"
                    className=""
                  />

                  {isLoggingOut ? "Logging out..." : "Logout"}
                </div>
              </button>
            </div>
          </div>

          <button
            type="button"
            className="avatar border-none"
            onClick={openAvatarModal}
            title="Change profile picture"
            aria-label="Change profile picture"
          >
            <UserAvatar
              avatarUrl={user?.avatarUrl}
              username={user?.username ?? "User"}
              size={80}
            />
          </button>
        </div>
      </div>
      {isAvatarModalOpen && (
        <div className="fixed inset-0 z-90 flex items-center justify-center overflow-y-auto bg-black/40 p-4">
          <AvatarUploadModal
            isOpen={isAvatarModalOpen}
            onClose={closeAvatarModal}
          />
        </div>
      )}
    </>
  );
};
