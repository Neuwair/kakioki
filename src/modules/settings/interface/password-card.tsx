"use client";

import { ensurePrivateKeyAvailable } from "@/lib/client/helpers/helper-libsodium";
import { useTimedAlert } from "@/modules/settings/hooks/use-global-alert";
import { buildPasswordChangePayload } from "@/modules/settings/lib/build-password-change-payload";
import { updateProfile } from "@/modules/settings/lib/profile-update";
import type { User } from "@/types/types-media";
import { faEye, faEyeSlash } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useState } from "react";
import { SettingsSubmitActions } from "./settings-buttons";
import { TimedAlertMessage } from "../components/settings-alert-globe";

export function PasswordSection({
  user,
  refreshCurrentUser
}: {
  user: User | null;
  refreshCurrentUser: () => Promise<void>;
}) {
  const [password, setPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSavingPassword, setIsSavingPassword] = useState(false);
  const passwordAlert = useTimedAlert();

  const hasPasswordFields =
    password.trim().length > 0 && newPassword.trim().length > 0;

  const hasPasswordAlert = Boolean(
    passwordAlert.error || passwordAlert.success || passwordAlert.visible
  );

  const cancelPasswordChange = () => {
    setPassword("");
    setNewPassword("");
    passwordAlert.reset();
  };

  const handleSubmit = async (event: React.SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    passwordAlert.reset();
    setIsSavingPassword(true);

    if (!user?.id) {
      passwordAlert.showError("User not authenticated");
      setIsSavingPassword(false);
      return;
    }

    if (password.trim().length === 0) {
      passwordAlert.showError(
        "Please enter your current password to change your password."
      );
      setIsSavingPassword(false);
      return;
    }

    if (newPassword.trim().length < 8) {
      passwordAlert.showError(
        "New password must be at least 8 characters long."
      );
      setIsSavingPassword(false);
      return;
    }

    if (password === newPassword) {
      passwordAlert.showError(
        "New password must be different from your current password."
      );
      setIsSavingPassword(false);
      return;
    }

    if (!user.authSalt) {
      passwordAlert.showError("Account is not E2EE-enabled");
      setIsSavingPassword(false);
      return;
    }

    try {
      const privateKey = await ensurePrivateKeyAvailable();
      const payload = buildPasswordChangePayload({
        privateKey,
        password,
        newPassword,
        authSalt: user.authSalt
      });

      const { ok, data } = await updateProfile(payload);

      if (ok) {
        passwordAlert.showSuccess();
        setPassword("");
        setNewPassword("");
        await refreshCurrentUser();
      } else {
        passwordAlert.showError(data?.error || "Failed to update profile");
      }
    } catch {
      passwordAlert.showError("Network error");
    } finally {
      setIsSavingPassword(false);
    }
  };

  return (
    <form
      aria-label="Change password"
      aria-busy={isSavingPassword}
      onSubmit={handleSubmit}
      className="glass flex w-full flex-col gap-4"
    >
      <div className="flex flex-1 flex-col gap-4">
        <div className="flex flex-col gap-4">
          <label htmlFor="currentPassword" className="label-font">
            Current Password
          </label>
          <input
            type="password"
            id="currentPassword"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            autoComplete="current-password"
            className="input input-password"
            placeholder="Enter current password"
          />
        </div>
        <div className="flex flex-col gap-4">
          <label htmlFor="newPassword" className="label-font">
            New Password
          </label>
          <div className="relative">
            <input
              type={showPassword ? "text" : "password"}
              id="newPassword"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
              autoComplete="new-password"
              className="input input-password"
              placeholder="Enter new password"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="btn btn-eye-password"
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              <FontAwesomeIcon icon={showPassword ? faEyeSlash : faEye} />
            </button>
          </div>
        </div>
      </div>
      <div
        className={
          hasPasswordAlert || hasPasswordFields
            ? "flex flex-col gap-4"
            : "hidden"
        }
      >
        <TimedAlertMessage
          alert={passwordAlert}
          successText="Password Changed Successfully!"
        />
        {hasPasswordFields && (
          <SettingsSubmitActions
            onCancel={cancelPasswordChange}
            isSaving={isSavingPassword}
          />
        )}
      </div>
    </form>
  );
}
