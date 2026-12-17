"use client";

import { KAKIOKI_CONFIG } from "@/config/kakioki-config";
import { UseSignInForm } from "@/modules/auth/helpers/helper-auth";
import { PasswordToggleButton } from "@/modules/auth/components/password-toggle-button";
import { EmailInput } from "@/modules/auth/components/email-input";
import React, { useState } from "react";
import type { SignInFormProps } from "@/types/types-auth";

export const SignInForm: React.FC<SignInFormProps> = ({
  onSubmit,
  onSwitchToSignUp,
  isLoading = false
}) => {
  const {
    email,
    setEmail,
    password,
    setPassword,
    rememberDevice,
    setRememberDevice,
    handleSubmit
  } = UseSignInForm(onSubmit);

  const [showPassword, setShowPassword] = useState(false);
  const titleId = "signin-title";
  const descriptionId = "signin-description";

  return (
    <div
      role="region"
      aria-labelledby={titleId}
      className="glass box-interface"
    >
      <div className="flex flex-col text-center">
        <h2 id={titleId} className="font-title py-4">
          Sign in
        </h2>

        <p id={descriptionId} className="font-sub-title py-4">
          Welcome back to Kakioki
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
          label="@Email"
          placeholder="Enter your @email"
          maxLength={KAKIOKI_CONFIG.account.normalizedEmailLength}
        />

        <div className="flex flex-col">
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
              autoComplete="current-password"
              maxLength={KAKIOKI_CONFIG.account.normalizedEmailLength}
              aria-required="true"
              className="input pr-10"
              placeholder="Enter a secure password"
            />

            <PasswordToggleButton
              show={showPassword}
              onToggle={() => setShowPassword((v) => !v)}
            />
          </div>
        </div>

        <label htmlFor="remember-device" className="rem-device-hint">
          <input
            type="checkbox"
            id="remember-device"
            checked={rememberDevice}
            onChange={(e) => setRememberDevice(e.target.checked)}
            className="h-4 w-4 cursor-pointer accent-yellow-500"
          />

          <span className="font-sub-title">Remember this device</span>
        </label>

        <div className="flex flex-col gap-2">
          <button
            type="submit"
            disabled={isLoading || !email || !password}
            aria-busy={isLoading}
            className="btn"
          >
            {isLoading ? (
              <span className="flex items-center justify-center gap-2">
                <span
                  aria-hidden="true"
                  className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent text-sm sm:text-lg"
                />
                Signing in...
              </span>
            ) : (
              "Sign in"
            )}
          </button>

          <button type="button" onClick={onSwitchToSignUp} className="btn">
            Create account
          </button>
        </div>
      </form>
    </div>
  );
};
