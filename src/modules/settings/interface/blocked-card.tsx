"use client";

import { getAuthHeaders } from "@/modules/auth/helpers/helper-auth";
import { SafeImage } from "@/modules/chat/interface/message-bubble-media";
import { useFriendRelationships } from "@/modules/friends/hooks/friend-relationships";
import { faSpinner, faUser } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useState } from "react";

export function BlockedUsersSection() {
  const { friends, refresh: refreshRelationships } = useFriendRelationships();
  const [unblockingIds, setUnblockingIds] = useState<Set<number>>(new Set());

  const blockedUsers = friends.filter((entry) => entry.blockedBySelf);

  const handleUnblockUser = async (targetUserId: number) => {
    if (unblockingIds.has(targetUserId)) {
      return;
    }

    setUnblockingIds((prev) => new Set(prev).add(targetUserId));

    try {
      const response = await fetch("/api/chat/unblock", {
        method: "POST",
        headers: {
          ...getAuthHeaders()
        },
        body: JSON.stringify({ targetUserId })
      });

      const data = await response.json().catch(() => null);

      if (!response.ok || !data?.success) {
        throw new Error(data?.error || "Unblock failed");
      }
      await refreshRelationships();
    } catch (unblockError) {
      console.error("Unblock user error:", unblockError);
    } finally {
      setUnblockingIds((prev) => {
        const next = new Set(prev);
        next.delete(targetUserId);
        return next;
      });
    }
  };

  return (
    <div className="glass flex flex-2 shrink-0 flex-col flex-wrap justify-start gap-4">
      <h3 className="label-font">Blocked users</h3>
      <div className="flex min-h-0 flex-1 flex-col justify-center gap-4">
        <div className="rounded-ui min-h-0 overflow-hidden">
          {blockedUsers.length === 0 ? (
            <div className="global-font flex justify-center text-center">
              There is none here.
            </div>
          ) : (
            <div className="scrollbar-hide flex max-h-80 flex-col overflow-y-auto">
              <ul className="divide-y divide-white/10">
                {blockedUsers.map((entry) => {
                  const isUnblocking = unblockingIds.has(entry.user.id);
                  return (
                    <li
                      key={entry.user.id}
                      className="flex flex-row flex-wrap items-center justify-between gap-1 p-4 px-4 transition-colors hover:bg-black/20"
                    >
                      <div className="flex flex-row flex-wrap items-center justify-center gap-4 align-middle">
                        <div className="global-font flex h-20 w-20 items-center justify-center overflow-hidden rounded-full border border-white/24">
                          {entry.user.avatarUrl ? (
                            <div className="relative h-full w-full">
                              <SafeImage
                                src={entry.user.avatarUrl}
                                alt={`${entry.user.username}'s avatar`}
                                fill
                                sizes="40px"
                                className="object-cover"
                              />
                            </div>
                          ) : (
                            <FontAwesomeIcon icon={faUser} />
                          )}
                        </div>
                        <div className="flex flex-col flex-wrap justify-center">
                          <h3 className="global-font">{entry.user.username}</h3>
                          <p className="global-font text-white/35">
                            ID: {entry.user.userId}
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-row flex-wrap items-center gap-4">
                        <button
                          type="button"
                          className="btn-cancel btn"
                          onClick={() => handleUnblockUser(entry.user.id)}
                          aria-label={`Unblock ${entry.user.username}`}
                          disabled={isUnblocking}
                        >
                          {isUnblocking ? (
                            <FontAwesomeIcon
                              icon={faSpinner}
                              aria-hidden="true"
                              className="loading-spinner h-4 w-4 animate-spin"
                            />
                          ) : null}
                          {isUnblocking ? "Unblocking" : "Unblock"}
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
