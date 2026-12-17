"use client";

import { ThemeBackgroundBlur } from "@/app/stylesheet/theme/theme-background-blur";
import { DarkModeInitializer } from "@/app/stylesheet/theme/theme-toggle-dark-mode";
import { KAKIOKI_CONFIG } from "@/config/kakioki-config";
import { setStoredCurrentUserPresenceStatus } from "@/lib/client/logic/status-presence";
import { useCurrentUserPresence } from "@/lib/client/logic/realtime-user-presence";
import {
  handleBouncePressKeyDown,
  handleBouncePressPointerDown
} from "@/lib/client/ui/bounce-press";
import { useAuth } from "@/modules/auth/context/auth-provider";
import { UserInfoHeader } from "@/modules/interface/header";
import { BlockedUsersSection } from "@/modules/settings/interface/blocked-card";
import { EmailSection } from "@/modules/settings/interface/email-card";
import { PasswordSection } from "@/modules/settings/interface/password-card";
import { ProfileCard } from "@/modules/settings/interface/profile-card.tsx";
import { StatusSection } from "@/modules/settings/interface/status-card";
import type { PresenceStatus } from "@/types/types-user";
import { useEffect, useState } from "react";

export default function UserSettings({ onBack }: { onBack?: () => void } = {}) {
  const { user, refreshCurrentUser, isLoading } = useAuth();
  const presence = useCurrentUserPresence();
  const [isUpdatingStatus, setIsUpdatingStatus] =
    useState<PresenceStatus | null>(null);

  useEffect(() => {
    if (isUpdatingStatus === null) {
      return;
    }

    if (presence.status === isUpdatingStatus) {
      const timeoutId = window.setTimeout(() => setIsUpdatingStatus(null), 0);
      return () => window.clearTimeout(timeoutId);
    }

    const timeoutId = window.setTimeout(() => {
      setIsUpdatingStatus(null);
    }, KAKIOKI_CONFIG.ui.statusUpdateTimeoutMs);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [isUpdatingStatus, presence.status]);

  const handleStatusChange = async (nextStatus: PresenceStatus) => {
    if (!user?.id || isUpdatingStatus || presence.status === nextStatus) {
      return;
    }

    setIsUpdatingStatus(nextStatus);
    setStoredCurrentUserPresenceStatus(nextStatus);
  };

  return (
    <div className="flex h-full min-h-0 flex-col gap-4 overflow-y-auto p-4">
      <ThemeBackgroundBlur forceShow />
      <DarkModeInitializer />
      <UserInfoHeader />

      <div className="glass flex flex-row-reverse">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            onPointerDown={handleBouncePressPointerDown}
            onKeyDown={handleBouncePressKeyDown}
            aria-label="Back to chat"
            className="btn"
          >
            Home
          </button>
        )}
      </div>

      <ProfileCard
        user={user}
        isLoading={isLoading}
        presence={presence}
        refreshCurrentUser={refreshCurrentUser}
      />
      <div className="flex flex-col gap-4 sm:flex-row">
        <PasswordSection user={user} refreshCurrentUser={refreshCurrentUser} />
        <EmailSection
          user={user}
          isLoading={isLoading}
          refreshCurrentUser={refreshCurrentUser}
        />
      </div>
      <div className="flex flex-col gap-4 lg:flex-row">
        <StatusSection
          presence={presence}
          isUpdatingStatus={isUpdatingStatus}
          onStatusChange={handleStatusChange}
        />
        <BlockedUsersSection />
      </div>
    </div>
  );
}
