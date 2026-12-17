"use client";

import { KAKIOKI_CONFIG } from "@/config/kakioki-config";
import { normalizeEmail } from "@/lib/shared/normalize-email";
import { useTimedAlert } from "@/modules/settings/hooks/use-global-alert";
import { updateProfile } from "@/modules/settings/lib/profile-update";
import type { User } from "@/types/types-media";
import React, { useState } from "react";
import { SettingsSubmitActions } from "./settings-buttons";
import { TimedAlertMessage } from "../components/settings-alert-globe";

const { genericError: GENERIC_EMAIL_ERROR, safeErrors: SAFE_EMAIL_ERRORS } =
  KAKIOKI_CONFIG.emailValidation;

function resolveEmailSaveError(serverError: string | undefined): string {
  if (
    serverError &&
    SAFE_EMAIL_ERRORS.includes(
      serverError as (typeof SAFE_EMAIL_ERRORS)[number]
    )
  ) {
    return serverError;
  }
  return GENERIC_EMAIL_ERROR;
}

export function EmailSection({
  user,
  isLoading,
  refreshCurrentUser
}: {
  user: User | null;
  isLoading: boolean;
  refreshCurrentUser: () => Promise<void>;
}) {
  const initialEmail = user?.email || "";
  const [email, setEmail] = useState<string>(initialEmail);
  const [originalEmail, setOriginalEmail] = useState<string>(initialEmail);
  const [isEditingEmail, setIsEditingEmail] = useState(false);
  const [isSavingEmail, setIsSavingEmail] = useState(false);
  const emailAlert = useTimedAlert();

  const hasEmailAlert = Boolean(
    emailAlert.error || emailAlert.success || emailAlert.visible
  );

  React.useEffect(() => {
    if (isLoading) {
      return;
    }

    const currentEmail = user?.email || "";
    const timeoutId = window.setTimeout(() => {
      setOriginalEmail(currentEmail);

      if (!isEditingEmail) {
        setEmail(currentEmail);
      }
    }, 0);
    return () => window.clearTimeout(timeoutId);
  }, [isEditingEmail, isLoading, user?.email]);

  const startEmailEdit = () => {
    if (isEditingEmail) {
      return;
    }

    setEmail("");
    emailAlert.reset();
    setIsEditingEmail(true);
  };

  const cancelEmailChange = () => {
    setEmail("");
    setIsEditingEmail(false);
    emailAlert.reset();
  };

  const handleEmailSubmit = async (
    event: React.SyntheticEvent<HTMLFormElement>
  ) => {
    event.preventDefault();
    emailAlert.reset();
    setIsSavingEmail(true);

    if (!user?.id) {
      setIsSavingEmail(false);
      return;
    }

    const nextEmail = normalizeEmail(email);
    const currentEmail = normalizeEmail(originalEmail);
    const isValidEmail = /^[^\s@]+@[^\s@]+$/.test(nextEmail);

    if (nextEmail === currentEmail) {
      emailAlert.showError(
        "This @email address is the same as the current one."
      );
      setIsSavingEmail(false);
      return;
    }

    if (!isValidEmail) {
      emailAlert.showError("This @email address is invalid.");
      setIsSavingEmail(false);
      return;
    }

    try {
      const { ok, data } = await updateProfile({ email: nextEmail });

      if (ok) {
        setOriginalEmail(nextEmail);
        setEmail("");
        setIsEditingEmail(false);
        emailAlert.showSuccess();
        await refreshCurrentUser();
      } else {
        emailAlert.showError(resolveEmailSaveError(data?.error));
      }
    } catch {
      emailAlert.showError(GENERIC_EMAIL_ERROR);
    } finally {
      setIsSavingEmail(false);
    }
  };

  return (
    <form
      aria-label="Change email"
      aria-busy={isSavingEmail}
      onSubmit={handleEmailSubmit}
      noValidate
      className="glass flex w-full flex-col gap-4"
    >
      <div className="flex flex-1 flex-col gap-4">
        <div className="flex flex-col gap-4">
          <label htmlFor="currentEmail" className="label-font">
            Current @email
          </label>
          <input
            type="email"
            id="currentEmail"
            name="email"
            value={isEditingEmail ? email : originalEmail}
            onClick={startEmailEdit}
            onChange={(e) => setEmail(e.target.value)}
            readOnly={!isEditingEmail}
            autoComplete="email"
            className="input"
            placeholder="Enter your new @email"
          />
        </div>
      </div>
      <div
        className={
          hasEmailAlert || isEditingEmail ? "flex flex-col gap-4" : "hidden"
        }
      >
        <TimedAlertMessage
          alert={emailAlert}
          successText="Your @email address has been successfully changed!"
        />
        {isEditingEmail && (
          <SettingsSubmitActions
            onCancel={cancelEmailChange}
            isSaving={isSavingEmail}
          />
        )}
      </div>
    </form>
  );
}
