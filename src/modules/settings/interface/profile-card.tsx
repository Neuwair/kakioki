"use client";

import { ProfileBioEditor } from "@/modules/settings/interface/profile-card-bio";
import { ProfileHeader } from "@/modules/settings/interface/profile-card-data";
import type { PresenceStatus, User } from "@/types/types-user";

export function ProfileCard({
  user,
  isLoading,
  presence,
  refreshCurrentUser
}: {
  user: User | null;
  isLoading: boolean;
  presence: { status: PresenceStatus; isReady: boolean };
  refreshCurrentUser: () => Promise<void>;
}) {
  return (
    <div className="glass">
      <div className="flex w-full flex-col gap-4">
        <ProfileHeader user={user} presence={presence} />
        <ProfileBioEditor
          user={user}
          isLoading={isLoading}
          refreshCurrentUser={refreshCurrentUser}
        />
      </div>
    </div>
  );
}
