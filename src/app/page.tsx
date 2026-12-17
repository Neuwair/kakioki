"use client";

import { KAKIOKI_CONFIG } from "@/config/kakioki-config";
import { AvatarForm } from "@/modules/auth/components/form-avatar";
import { SignInForm } from "@/modules/auth/components/form-sign-in";
import { SignUpForm } from "@/modules/auth/components/form-sign-up";
import { UseHomePageLogic } from "@/modules/auth/helpers/helper-auth";
import { useEffect, useRef, useState } from "react";

export default function HomePage() {
  const {
    currentView,
    setCurrentView,
    error,
    isLoading,
    handleSignIn,
    handleSignUp,
    handleAvatarComplete,
    newUserId
  } = UseHomePageLogic();

  const [dismissedError, setDismissedError] = useState<string | null>(null);
  const [lastError, setLastError] = useState<string | null>(error);
  const mainRef = useRef<HTMLElement | null>(null);

  if (error !== lastError) {
    setLastError(error);
    setDismissedError(null);
  }

  useEffect(() => {
    mainRef.current?.focus();
  }, [currentView]);

  useEffect(() => {
    if (!error) return;
    const timer = setTimeout(
      () => setDismissedError(error),
      KAKIOKI_CONFIG.ui.errorDismissDelayMs
    );
    return () => clearTimeout(timer);
  }, [error]);

  const showError = Boolean(error) && error !== dismissedError;

  const renderContent = () => {
    switch (currentView) {
      case "signin":
        return (
          <SignInForm
            onSubmit={handleSignIn}
            onSwitchToSignUp={() => setCurrentView("signup")}
            isLoading={isLoading}
          />
        );
      case "signup":
        return (
          <SignUpForm
            onSubmit={handleSignUp}
            onSwitchToSignIn={() => setCurrentView("signin")}
            isLoading={isLoading}
          />
        );
      case "avatar":
        return (
          <AvatarForm
            userId={newUserId}
            onSkip={handleAvatarComplete}
            onUploadSuccess={handleAvatarComplete}
          />
        );
      default:
        return (
          <div className="glass w-full max-w-md">
            <div className="flex flex-col text-center">
              <div className="flex flex-col">
                <h1 id="home-title" className="font-title py-4">
                  KAKiOKi
                </h1>

                <p className="font-sub-title py-4">Your world, your messages</p>
              </div>

              <div className="flex flex-col gap-2 py-4">
                <button
                  onClick={() => setCurrentView("signin")}
                  className="btn"
                >
                  Sign in
                </button>

                <button
                  onClick={() => setCurrentView("signup")}
                  className="btn"
                >
                  Create account
                </button>
              </div>
            </div>
          </div>
        );
    }
  };

  return (
    <main ref={mainRef} tabIndex={-1} className="layout">
      {renderContent()}
      {showError &&
        error &&
        (currentView === "signin" || currentView === "signup") && (
          <div
            role="alert"
            aria-live="assertive"
            className="error-alert w-full max-w-md"
          >
            {error}
          </div>
        )}
    </main>
  );
}
