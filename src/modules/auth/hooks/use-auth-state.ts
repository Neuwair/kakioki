"use client";

import { useCallback, useRef, useState } from "react";
import { clearAuthState } from "@/modules/auth/lib/auth-session";
import type { User } from "@/types/types-user";

export function useAuthState() {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const isMountedRef = useRef(false);
  const isLoggingOutRef = useRef(false);
  const hasLoggedOutRef = useRef(false);
  const authEpochRef = useRef(0);

  const bumpAuthEpoch = useCallback(() => {
    authEpochRef.current += 1;
  }, []);

  const setLoggingOut = useCallback((value: boolean) => {
    isLoggingOutRef.current = value;
    setIsLoggingOut(value);
  }, []);

  const clearLocalSession = useCallback(async () => {
    bumpAuthEpoch();
    await clearAuthState(setUser);
  }, [bumpAuthEpoch]);

  return {
    user,
    setUser,
    isLoading,
    setIsLoading,
    isLoggingOut,
    setLoggingOut,
    isMountedRef,
    isLoggingOutRef,
    hasLoggedOutRef,
    authEpochRef,
    bumpAuthEpoch,
    clearLocalSession
  };
}
