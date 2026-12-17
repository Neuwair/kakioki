"use client";

import { useFriendRelationships } from "@/modules/friends/hooks/friend-relationships";
import type { FriendListEntry } from "@/types/types-user.ts";
import React from "react";
import { FriendListHeader } from "./friend-list.tsx";
import { FriendRequestsHeader } from "./friend-requests.tsx";
import { FriendSearchHeader } from "./friend-searchbar.tsx";

interface FriendManagerHeaderProps {
  onSelectFriend?: (friend: FriendListEntry) => void;
  isCollapsed?: boolean;
}

export const FriendManagerHeader: React.FC<FriendManagerHeaderProps> = ({
  onSelectFriend,
  isCollapsed = false
}) => {
  const {
    friends,
    incoming,
    outgoing,
    isLoading,
    error,
    acceptingIds,
    cancelingIds,
    decliningIds,
    acceptRequest,
    cancelOutgoing,
    declineIncoming,
    refresh
  } = useFriendRelationships();

  if (isCollapsed) {
    return null;
  }

  return (
    <div className="glass relative z-50 flex flex-col gap-4">
      <FriendSearchHeader onDefaultUserAdded={refresh} />
      {error && (
        <div
          role="alert"
          aria-live="assertive"
          className="alert-error-globe bounce-in-alert-globe"
        >
          {error}
        </div>
      )}
      <FriendListHeader
        friends={friends}
        isLoading={isLoading}
        onSelect={onSelectFriend}
      />
      <FriendRequestsHeader
        incoming={incoming}
        outgoing={outgoing}
        acceptingIds={acceptingIds}
        cancelingIds={cancelingIds}
        decliningIds={decliningIds}
        onAccept={acceptRequest}
        onDecline={declineIncoming}
        onCancel={cancelOutgoing}
      />
    </div>
  );
};
