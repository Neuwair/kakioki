"use client";

import { STATUS_OPTIONS } from "@/modules/settings/lib/status-options";
import {
  handleBouncePressKeyDown,
  handleBouncePressPointerDown
} from "@/lib/client/ui/bounce-press";
import type { PresenceStatus } from "@/types/types-user";

export function StatusSection({
  presence,
  isUpdatingStatus,
  onStatusChange
}: {
  presence: { status: PresenceStatus; isReady: boolean };
  isUpdatingStatus: PresenceStatus | null;
  onStatusChange: (nextStatus: PresenceStatus) => void;
}) {
  return (
    <div className="glass flex-1">
      <div className="flex flex-col gap-4">
        <h3 className="label-font">Change your status</h3>
        <div
          role="group"
          aria-label="Change your status"
          className="flex flex-col gap-4"
        >
          {STATUS_OPTIONS.map((option) => {
            const isUpdating = isUpdatingStatus === option.value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => onStatusChange(option.value)}
                disabled={isUpdatingStatus !== null}
                aria-pressed={presence.status === option.value}
                onPointerDown={handleBouncePressPointerDown}
                onKeyDown={handleBouncePressKeyDown}
                className={`btn ${option.className}`}
              >
                {isUpdating ? (
                  <span className="flex items-center justify-center gap-2">
                    <span
                      className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent"
                      aria-hidden="true"
                    />
                    {option.label}
                  </span>
                ) : (
                  option.label
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
