import { KAKIOKI_CONFIG } from "@/config/kakioki-config";
import type { PresenceMessage } from "ably";
import { DEFAULT_PRESENCE_STATUS, isPresenceStatus } from "./status-presence";
import type { PresenceStatus } from "@/types/types-user";

const PRESENCE_STALE_TTL_MS = KAKIOKI_CONFIG.presence.staleTtlMs;

export function readPresenceStatus(data: unknown): PresenceStatus {
  if (
    typeof data === "object" &&
    data !== null &&
    isPresenceStatus((data as { status?: unknown }).status)
  ) {
    return (data as { status: PresenceStatus }).status;
  }

  return DEFAULT_PRESENCE_STATUS;
}

const PRESENCE_CLOCK_SKEW_TOLERANCE_MS =
  KAKIOKI_CONFIG.presence.clockSkewToleranceMs;

export function readPresenceUpdatedAt(data: unknown): number {
  if (typeof data === "object" && data !== null) {
    const updatedAt = (data as { updatedAt?: unknown }).updatedAt;
    if (typeof updatedAt !== "number") {
      return 0;
    }
    return Math.min(updatedAt, Date.now() + PRESENCE_CLOCK_SKEW_TOLERANCE_MS);
  }
  return 0;
}

function isStale(data: unknown): boolean {
  return Date.now() - readPresenceUpdatedAt(data) > PRESENCE_STALE_TTL_MS;
}

function readPresenceIsPermanent(data: unknown): boolean {
  return (
    typeof data === "object" &&
    data !== null &&
    (data as { isPermanent?: unknown }).isPermanent === true
  );
}

export function hasPermanentOfflinePresence(
  members: PresenceMessage[],
  targetClientId: string
): boolean {
  return members.some(
    (member) =>
      member.clientId === targetClientId &&
      !isStale(member.data) &&
      readPresenceStatus(member.data) === "offline" &&
      readPresenceIsPermanent(member.data)
  );
}

export function resolvePresenceStatusFromClientId(
  members: PresenceMessage[],
  targetClientId: string
): PresenceStatus {
  const relevant = members.filter(
    (m) => m.clientId === targetClientId && !isStale(m.data)
  );

  if (relevant.length === 0) {
    return "offline";
  }

  let hasAway = false;

  for (const member of relevant) {
    const memberStatus = readPresenceStatus(member.data);

    if (memberStatus === "online") {
      return "online";
    }

    if (memberStatus === "away") {
      hasAway = true;
    }
  }

  return hasAway ? "away" : "offline";
}
