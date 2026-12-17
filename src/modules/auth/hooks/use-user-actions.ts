"use client";

import { useCallback } from "react";
import { cachePublicKey } from "@/lib/client/helpers/helper-libsodium";
import {
  persistAuthSession,
  refreshUser,
  uploadAvatar
} from "@/modules/auth/lib/auth-session";
import type { User } from "@/types/types-user";

export function useUserActions({
  user,
  setUser,
  isMountedRef
}: {
  user: User | null;
  setUser: React.Dispatch<React.SetStateAction<User | null>>;
  isMountedRef: React.RefObject<boolean>;
}) {
  const currentUserId = user?.id;

  const refreshCurrentUser = useCallback(async () => {
    if (!currentUserId) {
      return;
    }

    try {
      const result = await refreshUser();
      if (result.success && isMountedRef.current) {
        setUser(result.user);
        persistAuthSession(result.user);
        if (result.user.publicKey) {
          await cachePublicKey(result.user.publicKey);
        }
      }
    } catch (error) {
      console.error("Failed to refresh current user:", error);
    }
  }, [currentUserId, isMountedRef, setUser]);

  const updateAvatar = useCallback(
    async (file: File) => {
      if (!user) {
        return { success: false, error: "User not authenticated" };
      }

      try {
        const result = await uploadAvatar(file, user.id);
        if (!result.success) {
          return {
            success: false,
            error: result.error || "Avatar update failed"
          };
        }

        if (isMountedRef.current) {
          const updatedUser = { ...user, avatarUrl: result.avatarUrl };
          setUser(updatedUser);
          persistAuthSession(updatedUser);
        }

        return { success: true };
      } catch (error) {
        console.error("Avatar update error:", error);
        return { success: false, error: "An unexpected error occurred" };
      }
    },
    [user, isMountedRef, setUser]
  );

  return {
    refreshCurrentUser,
    updateAvatar
  };
}
