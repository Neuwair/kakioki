import { sessionKey } from "@/lib/client/helpers/helper-tab-session";
import type { PresencePayload, PresenceStatus } from "@/types/types-user";

export const CURRENT_USER_PRESENCE_STATUS_EVENT =
  "kakioki:presence-status-change";

export function getCurrentUserPresenceStatusStorageKey(): string {
  return sessionKey("presenceStatus");
}

export const DEFAULT_PRESENCE_STATUS: PresenceStatus = "online";

export function isPresenceStatus(value: unknown): value is PresenceStatus {
  return value === "online" || value === "away" || value === "offline";
}

export function getStoredCurrentUserPresenceStatus(): PresenceStatus {
  try {
    if (typeof window === "undefined") {
      return DEFAULT_PRESENCE_STATUS;
    }

    const storedStatus = window.localStorage.getItem(
      getCurrentUserPresenceStatusStorageKey()
    );

    return isPresenceStatus(storedStatus)
      ? storedStatus
      : DEFAULT_PRESENCE_STATUS;
  } catch {
    return DEFAULT_PRESENCE_STATUS;
  }
}

export function setStoredCurrentUserPresenceStatus(
  status: PresenceStatus
): void {
  try {
    if (typeof window === "undefined") {
      return;
    }

    window.localStorage.setItem(
      getCurrentUserPresenceStatusStorageKey(),
      status
    );
    window.dispatchEvent(
      new CustomEvent(CURRENT_USER_PRESENCE_STATUS_EVENT, {
        detail: status
      })
    );
  } catch {}
}

export function buildPresencePayload(
  status: PresenceStatus,
  isPermanent = false
): PresencePayload {
  return { status, updatedAt: Date.now(), isPermanent };
}
