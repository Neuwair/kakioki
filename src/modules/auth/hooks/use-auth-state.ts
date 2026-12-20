"use client";

import { closeRealtimeClient } from "@/lib/client/logic/realtime-ably";
import { clearAuthState } from "@/modules/auth/lib/auth-session";
import type { User } from "@/types/types-user";
import { useCallback, useEffect, useRef, useState } from "react";

export function useAuthState() {
  const [user, setUserState] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const isMountedRef = useRef(false);
  const isLoggingOutRef = useRef(false);
  const hasLoggedOutRef = useRef(false);
  const authEpochRef = useRef(0);
  const userRef = useRef(user);

  const setUser = useCallback((value: React.SetStateAction<User | null>) => {
    const nextUser =
      typeof value === "function" ? value(userRef.current) : value;
    if (userRef.current?.id !== nextUser?.id) {
      closeRealtimeClient();
    }
    setUserState(value);
  }, []);

  useEffect(() => {
    userRef.current = user;
  }, [user]);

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
  }, [bumpAuthEpoch, setUser]);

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
