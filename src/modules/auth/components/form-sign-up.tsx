"use client";

import { KAKIOKI_CONFIG } from "@/config/kakioki-config";
import { PasswordToggleButton } from "@/modules/auth/components/password-toggle-button";
import { EmailInput } from "@/modules/auth/components/email-input";
import { UseSignUpForm } from "@/modules/auth/helpers/helper-auth";
import { faEye, faEyeSlash } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import React, { useState } from "react";
import type { SignUpFormProps } from "@/types/types-auth";

export const SignUpForm: React.FC<SignUpFormProps> = ({
  onSubmit,
  onSwitchToSignIn,
  isLoading = false
}) => {
  const {
    email,
    setEmail,
    username,
    setUsername,
    password,
    setPassword,
    confirmPassword,
    setConfirmPassword,
    handleSubmit,
    isFormValid
  } = UseSignUpForm(onSubmit);

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const passwordsMismatch =
    Boolean(password) &&
    Boolean(confirmPassword) &&
    password !== confirmPassword;
  const titleId = "signup-title";
  const descriptionId = "signup-description";
  const mismatchId = "signup-password-mismatch";

  return (
    <div
      role="region"
      aria-labelledby={titleId}
      className="glass box-interface"
    >
      <div className="flex flex-col text-center">
        <h2 id={titleId} className="font-title py-4">
          Create account
        </h2>
        <p id={descriptionId} className="font-sub-title py-4">
          Your world, your messages
        </p>
      </div>
      <form
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        aria-busy={isLoading}
        onSubmit={handleSubmit}
        className="flex flex-col gap-2"
      >
        <EmailInput
          value={email}
          onChange={(value) => setEmail(value)}
          label="Email"
          placeholder="Enter your email"
          maxLength={KAKIOKI_CONFIG.account.normalizedEmailLength}
        />
        <div className="flex flex-col">
          <label htmlFor="username" className="label-font py-4">
            Username
          </label>
          <input
            type="text"
            id="username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
            autoComplete="username"
            maxLength={KAKIOKI_CONFIG.account.maxUsernameLength}
            aria-required="true"
            className="input pr-10"
            placeholder="Choose a username"
          />
        </div>

        <div className="flex flex-col gap-2">
          <label htmlFor="password" className="label-font py-4">
            Password
          </label>
          <div className="relative">
            <input
              type={showPassword ? "text" : "password"}
              id="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete="new-password"
              aria-required="true"
              className="input pr-10"
              placeholder="Create a password"
            />
            <PasswordToggleButton
              show={showPassword}
              onToggle={() => setShowPassword((v) => !v)}
            />
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <label htmlFor="confirmPassword" className="label-font py-4">
            Confirm Password
          </label>
          <div className="relative">
            <input
              type={showConfirmPassword ? "text" : "password"}
              id="confirmPassword"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
              autoComplete="new-password"
              aria-required="true"
              aria-invalid={passwordsMismatch}
              aria-describedby={passwordsMismatch ? mismatchId : undefined}
              className="input pr-10"
              placeholder="Confirm your password"
            />
            <button
              type="button"
              onClick={() => setShowConfirmPassword((v) => !v)}
              className="btn-eye-password btn"
              aria-label={
                showConfirmPassword
                  ? "Hide confirm password"
                  : "Show confirm password"
              }
            >
              <FontAwesomeIcon
                icon={showConfirmPassword ? faEyeSlash : faEye}
              />
            </button>
          </div>
          {passwordsMismatch && (
            <p
              id={mismatchId}
              role="alert"
              aria-live="assertive"
              className="alert-error-globe bounce-in-alert-globe"
            >
              Passwords do not match
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={isLoading || !isFormValid}
          aria-busy={isLoading}
          className="btn"
        >
          {isLoading ? (
            <span className="flex items-center justify-center gap-2">
              <span
                aria-hidden="true"
                className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent text-sm sm:text-lg"
              />
              Creating account...
            </span>
          ) : (
            "Create account"
          )}
        </button>
        <button type="button" onClick={onSwitchToSignIn} className="btn">
          Sign in
        </button>
      </form>
    </div>
  );
};
