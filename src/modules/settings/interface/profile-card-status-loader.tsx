import { getProfilePresencePresentation } from "@/modules/settings/lib/status-options";
import type { PresenceStatus } from "@/types/types-user";

export function ProfileStatusIndicator({
  presence
}: {
  presence: { status: PresenceStatus; isReady: boolean };
}) {
  if (!presence.isReady) {
    return (
      <div className="global-font flex animate-pulse cursor-default items-center gap-2">
        <span className="relative flex h-2.5 w-2.5">
          <span className="absolute inline-flex h-full w-full rounded-full bg-amber-600"></span>
        </span>
        Checking status…
      </div>
    );
  }

  const presentation = getProfilePresencePresentation(presence.status);

  return (
    <div
      data-testid="current-status"
      className={`global-font flex cursor-default items-center gap-2 ${presentation.labelColor}`}
    >
      <span className="relative flex h-2.5 w-2.5">
        <span
          className={`absolute inline-flex h-full w-full rounded-full ${presentation.haloColor} ${presence.status === "online" ? "motion-safe:animate-[ping_1.8s_ease-in-out_infinite]" : ""}`}
        ></span>
        <span
          className={`relative inline-flex h-2.5 w-2.5 rounded-full ${presentation.dotColor} ${presentation.dotAnimation}`}
        ></span>
      </span>
      {presentation.label}
    </div>
  );
}
