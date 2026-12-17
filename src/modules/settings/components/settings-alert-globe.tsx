"use client";

import type { TimedAlert } from "@/modules/settings/hooks/use-global-alert";

export function TimedAlertMessage({
  alert,
  successText
}: {
  alert: TimedAlert;
  successText?: string;
}) {
  if (!alert.error && !alert.success && !alert.visible) {
    return null;
  }

  return (
    <div
      role={alert.error ? "alert" : "status"}
      aria-live={alert.error ? "assertive" : "polite"}
      className={`flex cursor-default flex-row justify-start text-center align-middle ${
        alert.visible ? "animate-alert-bounce-in" : "animate-alert-bounce-out"
      } ${alert.error ? "alert-error-globe" : "alert-success-globe"}`}
    >
      {" "}
      {alert.error || (alert.success ? successText : "")}
    </div>
  );
}
