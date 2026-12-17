"use client";

import {
  handleBouncePressKeyDown,
  handleBouncePressPointerDown
} from "@/lib/client/ui/bounce-press";
import type {
  FriendRequestsHeaderProps,
  IncomingRequestRowProps,
  OutgoingRequestRowProps
} from "@/types/types-user";
import React from "react";

const IncomingRequestRow: React.FC<IncomingRequestRowProps> = ({
  entry,
  isAccepting,
  isDeclining,
  onAccept,
  onDecline
}) => {
  return (
    <div className="glass flex flex-row justify-between">
      <div className="flex flex-col flex-wrap justify-center gap-4">
        <h3 className="global-font">{entry.user.username}</h3>
        <p className="global-font animate-pulse text-white/32">
          Wants to connect...
        </p>
      </div>
      <div className="flex flex-row gap-4">
        <button
          type="button"
          className="btn btn-accept"
          onClick={() => onAccept(entry.user.id)}
          onPointerDown={handleBouncePressPointerDown}
          onKeyDown={handleBouncePressKeyDown}
          aria-label={`Accept friend request from ${entry.user.username}`}
          disabled={isAccepting}
        >
          <div className="flex items-center justify-center gap-4">
            {isAccepting && (
              <span
                className="loading-spinner h-4 w-4 animate-spin"
                aria-hidden="true"
              />
            )}
            {isAccepting ? "Accepting" : "Accept"}
          </div>
        </button>
        <button
          type="button"
          className="btn btn-cancel"
          onClick={() => onDecline(entry.user.id)}
          onPointerDown={handleBouncePressPointerDown}
          onKeyDown={handleBouncePressKeyDown}
          aria-label={`Decline friend request from ${entry.user.username}`}
          disabled={isDeclining}
        >
          <div className="flex items-center justify-center gap-4">
            {isDeclining && (
              <span
                className="loading-spinner h-4 w-4 animate-spin"
                aria-hidden="true"
              />
            )}
            {isDeclining ? "Removing" : "Decline"}
          </div>
        </button>
      </div>
    </div>
  );
};

const OutgoingRequestRow: React.FC<OutgoingRequestRowProps> = ({
  entry,
  isCanceling,
  onCancel
}) => {
  return (
    <div className="glass flex flex-row justify-between">
      <div className="flex flex-col flex-wrap justify-center gap-4">
        <h3 className="global-font">{entry.user.username}</h3>
        <p className="global-font animate-pulse text-white/32">
          Waiting for you...
        </p>
      </div>
      <button
        type="button"
        className="btn btn-cancel"
        onClick={() => onCancel(entry.user.id)}
        onPointerDown={handleBouncePressPointerDown}
        onKeyDown={handleBouncePressKeyDown}
        aria-label={`Cancel outgoing friend request to ${entry.user.username}`}
        disabled={isCanceling}
      >
        <div className="flex items-center justify-center gap-4">
          {isCanceling && (
            <span
              className="loading-spinner h-4 w-4 animate-spin"
              aria-hidden="true"
            />
          )}
          {isCanceling ? "Cancelling" : "Cancel"}
        </div>
      </button>
    </div>
  );
};

export const FriendRequestsHeader: React.FC<FriendRequestsHeaderProps> = ({
  incoming,
  outgoing,
  acceptingIds,
  cancelingIds,
  decliningIds,
  onAccept,
  onDecline,
  onCancel
}) => {
  const incomingCount = incoming.length;
  const outgoingCount = outgoing.length;

  if (incomingCount === 0 && outgoingCount === 0) {
    return null;
  }

  return (
    <div className="relative flex flex-col flex-wrap gap-4">
      <div className="global-font flex cursor-default items-center justify-between text-white/32">
        <span>Friend Requests ({incomingCount})</span>
        {outgoingCount > 0 && <span>Outgoing: {outgoingCount}</span>}
      </div>

      <div>
        {incoming.map((entry) => (
          <IncomingRequestRow
            key={`incoming-${entry.user.id}`}
            entry={entry}
            isAccepting={acceptingIds.has(entry.user.id)}
            isDeclining={decliningIds.has(entry.user.id)}
            onAccept={onAccept}
            onDecline={onDecline}
          />
        ))}

        {outgoing.map((entry) => (
          <OutgoingRequestRow
            key={`outgoing-${entry.user.id}`}
            entry={entry}
            isCanceling={cancelingIds.has(entry.user.id)}
            onCancel={onCancel}
          />
        ))}
      </div>
    </div>
  );
};
