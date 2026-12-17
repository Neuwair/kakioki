"use client";

import { useFriendRealtime } from "@/lib/client/logic/realtime-friend";
import { getAuthHeaders } from "@/modules/auth/helpers/helper-auth";
import { KAKIOKI_CONFIG } from "@/config/kakioki-config";
import type {
  FriendProfile,
  SelectedFriendPreview,
  FriendProfileResponse,
  ResolvedFriendPreview
} from "@/types/types-user";
import { useCallback, useEffect, useState } from "react";

function resolveBio(bio: string | null | undefined): string {
  const trimmed = bio?.trim();
  return trimmed && trimmed.length > 0
    ? trimmed
    : KAKIOKI_CONFIG.account.defaultBio;
}

function basePreview(
  selectedFriend: SelectedFriendPreview
): ResolvedFriendPreview {
  return {
    username: selectedFriend.username,
    avatarUrl: selectedFriend.avatarUrl,
    userId: selectedFriend.userId || "----",
    bio: resolveBio(selectedFriend.bio)
  };
}

export function useFriendProfile(
  selectedFriend: SelectedFriendPreview | null | undefined,
  blockedByFriend = false
): ResolvedFriendPreview | null {
  const [friendProfile, setFriendProfile] = useState<FriendProfile | null>(
    null
  );

  useEffect(() => {
    if (!selectedFriend?.id) {
      return;
    }

    const controller = new AbortController();
    const friendId = selectedFriend.id;

    const fetchFriendProfile = async () => {
      try {
        const response = await fetch(
          `/api/friend/profile?friendId=${friendId}`,
          {
            headers: getAuthHeaders(),
            signal: controller.signal
          }
        );

        const data = (await response
          .json()
          .catch(() => ({}))) as FriendProfileResponse;

        if (!response.ok || !data.friend) {
          return;
        }

        setFriendProfile(data.friend);
      } catch {
        return;
      }
    };

    void fetchFriendProfile();

    return () => {
      controller.abort();
    };
  }, [selectedFriend?.id]);

  const selectedFriendId = selectedFriend?.id;

  useFriendRealtime(
    useCallback(
      (event) => {
        if (
          event.type !== "friend_profile_updated" ||
          !selectedFriendId ||
          event.user.id !== selectedFriendId
        ) {
          return;
        }

        setFriendProfile((previous) => ({
          id: event.user.id,
          userId: event.user.user_id,
          username: event.user.username,
          avatarUrl: blockedByFriend
            ? undefined
            : (event.user.avatar_url ?? previous?.avatarUrl ?? undefined),
          bio: event.user.bio ?? previous?.bio
        }));
      },
      [selectedFriendId, blockedByFriend]
    )
  );

  if (!selectedFriend) {
    return null;
  }

  const base = basePreview(selectedFriend);

  if (blockedByFriend) {
    return { ...base, avatarUrl: undefined };
  }

  if (!friendProfile || friendProfile.id !== selectedFriend.id) {
    return base;
  }

  return {
    username: friendProfile.username,
    avatarUrl: blockedByFriend ? undefined : friendProfile.avatarUrl,
    userId: friendProfile.userId,
    bio: resolveBio(friendProfile.bio)
  };
}
