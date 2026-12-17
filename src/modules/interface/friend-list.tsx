"use client";

import { useHorizontalWheelScroll } from "@/modules/friends/hooks/use-horizontal-wheel-scroll";
import type {
  FriendListHeaderProps,
  FriendScrollListProps
} from "@/types/types-user";
import React from "react";
import { FriendItem } from "./friend-card";

const FriendScrollList: React.FC<FriendScrollListProps> = ({
  friends,
  onSelect
}) => {
  const { scrollRef } = useHorizontalWheelScroll();

  return (
    <div
      ref={scrollRef}
      aria-label="Friends list"
      className="scrollbar-hide glass w-full overflow-x-auto"
    >
      <div className="inline-block min-w-full">
        <div className="flex flex-row items-center whitespace-nowrap">
          {friends.map((entry) => (
            <FriendItem
              key={entry.user.id}
              friend={entry.user}
              blockedByFriend={entry.blockedByFriend ?? false}
              onClick={() => onSelect?.(entry)}
            />
          ))}
        </div>
      </div>
    </div>
  );
};

export const FriendListHeader: React.FC<FriendListHeaderProps> = ({
  friends,
  isLoading,
  onSelect
}) => {
  if (isLoading) {
    return (
      <div className="relative overflow-hidden">
        <div role="status" aria-live="polite" className="loading-item">
          <div className="h-16 w-16 rounded-full bg-white/10" />
          <div className="rounded-ui h-12 flex-1 bg-white/10" />
          <span className="sr-only">Loading...</span>
        </div>
      </div>
    );
  }

  if (friends.length === 0) {
    return (
      <div className="relative overflow-hidden">
        <div className="glass flex animate-pulse justify-center">
          <p className="global-font">You have no friends.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative w-full overflow-hidden">
      <FriendScrollList friends={friends} onSelect={onSelect} />
    </div>
  );
};
