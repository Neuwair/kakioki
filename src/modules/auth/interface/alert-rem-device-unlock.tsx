"use client";

import { KAKIOKI_CONFIG } from "@/config/kakioki-config";
import { useAuth } from "@/modules/auth/context/auth-provider";
import { faEye, faEyeSlash } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import React, { useCallback, useState } from "react";

export function E2EEReauthGate() {
  const { e2eeLockState, unlock } = useAuth();
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isLocked = e2eeLockState === "locked";

  const handleSubmit = useCallback(
    async (event: React.SubmitEvent<HTMLFormElement>) => {
      event.preventDefault();
      if (!password || isSubmitting) {
        return;
      }
      setIsSubmitting(true);
      setError(null);
      const result = await unlock(password);
      if (result.success) {
        setPassword("");
      } else {
        setError(result.error || "Unable to unlock");
      }
      setIsSubmitting(false);
    },
    [isSubmitting, password, unlock]
  );

  if (!isLocked) {
    return null;
  }

  const titleId = "e2ee-unlock-title";
  const descriptionId = "e2ee-unlock-description";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
    >
      <div className="glass">
        <div className="flex flex-col text-center">
          <h3 id={titleId} className="font-title">
            Unlock your messages
          </h3>

          <p id={descriptionId} className="font-sub-title p-4">
            Enter your password to restore your private key in memory. If you
            chose to remember this device, an encrypted copy is kept in this
            browser.
          </p>
        </div>

        <form
          aria-labelledby={titleId}
          aria-describedby={descriptionId}
          aria-busy={isSubmitting}
          onSubmit={handleSubmit}
          className="flex flex-col gap-4"
        >
          <div className="flex flex-col gap-4">
            <label htmlFor="e2ee-unlock-password" className="label-font">
              Password
            </label>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                id="e2ee-unlock-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
                autoFocus
                autoComplete="current-password"
                maxLength={KAKIOKI_CONFIG.account.normalizedEmailLength}
                aria-required="true"
                aria-invalid={error ? true : undefined}
                className="input pr-10"
                placeholder="Enter your password"
              />
              <button
                type="button"
                onClick={() => setShowPassword((value) => !value)}
                className="btn btn-eye-password"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                <FontAwesomeIcon icon={showPassword ? faEyeSlash : faEye} />
              </button>
            </div>
          </div>

          {error ? (
            <p
              role="alert"
              aria-live="assertive"
              className="alert-error-globe bounce-in-alert-globe"
            >
              {error}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={isSubmitting || !password}
            aria-busy={isSubmitting}
            className="btn btn-special"
          >
            {isSubmitting ? (
              <span className="flex items-center justify-center gap-4">
                <span
                  aria-hidden="true"
                  className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent"
                />
                Unlocking...
              </span>
            ) : (
              "Unlock"
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
