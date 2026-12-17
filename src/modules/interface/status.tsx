"use client";

import { useUserPresence } from "@/lib/client/logic/realtime-user-presence";
import { ProfileStatusIndicator } from "@/modules/settings/interface/profile-card-status-loader";
import type {
  PresenceStatus,
  PresencePresentation,
  UserPresenceStatusProps
} from "@/types/types-user";
import React from "react";

const PRESENCE_PRESENTATIONS: Record<PresenceStatus, PresencePresentation> = {
  online: {
    label: "Online",
    labelColor: "text-emerald-200",
    dotColor: "bg-emerald-400",
    haloColor: "bg-emerald-400/60",
    dotAnimation: "animate-pulse",
    haloAnimation: "motion-safe:animate-[ping_1.8s_ease-in-out_infinite]"
  },
  away: {
    label: "Away",
    labelColor: "text-amber-200",
    dotColor: "bg-amber-400",
    haloColor: "bg-amber-400/50",
    dotAnimation: "",
    haloAnimation: ""
  },
  offline: {
    label: "Offline",
    labelColor: "text-rose-200",
    dotColor: "bg-rose-400",
    haloColor: "bg-rose-400/50",
    dotAnimation: "",
    haloAnimation: ""
  }
};

const PresenceDot: React.FC<{ status: PresenceStatus }> = ({ status }) => {
  const presentation = PRESENCE_PRESENTATIONS[status];

  return (
    <span aria-hidden="true" className="relative flex h-2.5 w-2.5 shrink-0">
      <span
        className={`absolute inline-flex h-full w-full rounded-full ${presentation.haloColor} ${presentation.haloAnimation}`}
      ></span>
      <span
        className={`relative inline-flex h-2.5 w-2.5 rounded-full ${presentation.dotColor} ${presentation.dotAnimation}`}
      ></span>
    </span>
  );
};

export const UserPresenceStatus: React.FC<UserPresenceStatusProps> = ({
  userId,
  className = "",
  textClassName = "text-sm",
  hasRecentlySentMessage = false,
  blockedByFriend = false
}) => {
  const presence = useUserPresence(userId, !blockedByFriend);

  if (blockedByFriend) {
    return (
      <div
        role="status"
        aria-live="polite"
        className={`flex items-center gap-2 ${className}`.trim()}
      >
        <ProfileStatusIndicator
          presence={{ status: "offline", isReady: true }}
        />
      </div>
    );
  }

  const presenceStatus = presence.isReady ? presence.status : "offline";
  const resolvedStatus =
    hasRecentlySentMessage &&
    presenceStatus === "offline" &&
    !presence.isPermanent
      ? "online"
      : presenceStatus;
  const presentation = PRESENCE_PRESENTATIONS[resolvedStatus];

  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex items-center gap-2 ${presentation.labelColor} ${textClassName} ${className}`.trim()}
    >
      <PresenceDot status={resolvedStatus} />
      {presentation.label}
    </div>
  );
};
