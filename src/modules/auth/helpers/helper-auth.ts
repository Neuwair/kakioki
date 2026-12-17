"use client";

import { useAuth } from "@/modules/auth/context/auth-provider";
import type { ViewMode } from "@/types/types-auth";
import { useRouter } from "next/navigation";
import type { SyntheticEvent } from "react";
import { useCallback, useEffect, useState } from "react";

export function getAuthHeaders(): { [key: string]: string } {
  return {
    "Content-Type": "application/json"
  };
}

export function UseHomePageLogic() {
  const [currentView, setCurrentView] = useState<ViewMode>("home");
  const [error, setError] = useState<string | null>(null);
  const [newUserId, setNewUserId] = useState<number | null>(null);
  const { isAuthenticated, login, signup, clearSession, isLoading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (
      isAuthenticated &&
      currentView !== "avatar" &&
      currentView !== "signup"
    ) {
      router.push("/chat");
    }
  }, [isAuthenticated, currentView, router]);

  const handleSignIn = async (
    email: string,
    password: string,
    rememberDevice: boolean
  ) => {
    setError(null);

    try {
      const result = await login(email, password, rememberDevice);

      if (!result.success && result.error) {
        setError(result.error);
      }
    } catch (error) {
      console.error("Sign in error:", error);
      setError("An unexpected error occurred during sign in.");
    }
  };

  const handleSignUp = async (
    email: string,
    username: string,
    password: string
  ) => {
    setError(null);

    try {
      const result = await signup(email, username, password);

      if (result.success) {
        setNewUserId(result.userId || null);
        setCurrentView("avatar");
      } else if (result.error) {
        setError(result.error);
      }
    } catch (error) {
      console.error("Sign up error:", error);
      setError("An unexpected error occurred during sign up.");
    }
  };

  const handleAvatarComplete = useCallback(async () => {
    try {
      await clearSession();
      setCurrentView("signin");
    } catch (error) {
      console.error("Failed to end registration session:", error);
      setError("Unable to end your session. Please try again.");
    }
  }, [clearSession]);

  return {
    currentView,
    setCurrentView,
    error,
    setError,
    isLoading,
    handleSignIn,
    handleSignUp,
    handleAvatarComplete,
    newUserId
  } as const;
}

export const UseSignInForm = (
  onSubmit: (email: string, password: string, rememberDevice: boolean) => void
) => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberDevice, setRememberDevice] = useState(true);

  const handleSubmit = useCallback(
    (e: SyntheticEvent<HTMLFormElement>) => {
      e.preventDefault();
      if (email && password) onSubmit(email, password, rememberDevice);
    },
    [email, password, rememberDevice, onSubmit]
  );

  return {
    email,
    setEmail,
    password,
    setPassword,
    rememberDevice,
    setRememberDevice,
    handleSubmit
  };
};

export const UseSignUpForm = (
  onSubmit: (email: string, username: string, password: string) => void
) => {
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const handleSubmit = useCallback(
    (e: SyntheticEvent<HTMLFormElement>) => {
      e.preventDefault();
      if (email && username && password && password === confirmPassword) {
        onSubmit(email, username, password);
      }
    },
    [email, username, password, confirmPassword, onSubmit]
  );

  const isFormValid = !!(
    email &&
    username &&
    password &&
    password === confirmPassword
  );

  return {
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
  };
};
