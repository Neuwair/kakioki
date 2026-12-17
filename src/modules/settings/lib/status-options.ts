import type { PresenceStatus } from "@/types/types-user";

export type StatusOption = {
  value: PresenceStatus;
  label: string;
  className: string;
};

export const STATUS_OPTIONS: StatusOption[] = [
  {
    value: "online",
    label: "Online",
    className: "bg-lime-700 hover:bg-lime-800 online-btn"
  },
  {
    value: "away",
    label: "Away",
    className: "bg-amber-600 hover:bg-amber-700 away-btn"
  },
  {
    value: "offline",
    label: "Offline",
    className: "bg-red-600 hover:bg-red-800 offline-btn"
  }
];

export function getProfilePresencePresentation(status: PresenceStatus) {
  const isOnline = status === "online";
  const isAway = status === "away";

  return {
    label: isOnline ? "Online" : isAway ? "Away" : "Offline",
    labelColor: isOnline
      ? "text-emerald-200"
      : isAway
        ? "text-amber-200"
        : "text-rose-200",
    dotColor: isOnline
      ? "bg-emerald-400"
      : isAway
        ? "bg-amber-400"
        : "bg-rose-400",
    haloColor: isOnline
      ? "bg-emerald-400/60"
      : isAway
        ? "bg-amber-400/50"
        : "bg-rose-400/50",
    dotAnimation: isOnline ? "animate-pulse" : ""
  };
}
