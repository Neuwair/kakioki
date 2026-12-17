"use client";

import { useAccountLifecycle } from "@/modules/auth/hooks/use-account-lifecycle";
import { useAuthBroadcast } from "@/modules/auth/hooks/use-auth-broadcast";
import { useAuthMutations } from "@/modules/auth/hooks/use-auth-mutations";
import { useAuthState } from "@/modules/auth/hooks/use-auth-state";
import { useE2EELockState } from "@/modules/auth/hooks/use-e2ee-lock-state";
import { useLastSeenSync } from "@/modules/auth/hooks/use-last-seen-sync";
import { usePresenceSync } from "@/modules/auth/hooks/use-presence-sync";
import { useUserActions } from "@/modules/auth/hooks/use-user-actions";
import { runAuthCheck } from "@/modules/auth/lib/auth-check";
import type { AuthContextType } from "@/types/types-auth";
import React, { createContext, useContext, useEffect, useMemo } from "react";

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({
  children
}) => {
  const {
    user,
    setUser,
    isLoading,
    setIsLoading,
    isLoggingOut,
    setLoggingOut,
    isMountedRef,
    hasLoggedOutRef,
    bumpAuthEpoch,
    clearLocalSession,
    authEpochRef
  } = useAuthState();

  const e2eeLockState = useE2EELockState();

  const { leavePresence } = usePresenceSync(user?.id);
  useLastSeenSync(user?.id, hasLoggedOutRef);
  const { broadcastLogout } = useAuthBroadcast({
    hasLoggedOutRef,
    setLoggingOut,
    clearLocalSession
  });

  const { unlock, login, signup, clearSession, logout } = useAuthMutations({
    user,
    setUser,
    setIsLoading,
    bumpAuthEpoch,
    setLoggingOut,
    clearLocalSession,
    leavePresence,
    broadcastLogout,
    hasLoggedOutRef
  });

  const { refreshCurrentUser, updateAvatar } = useUserActions({
    user,
    setUser,
    isMountedRef
  });

  useAccountLifecycle(user?.id, logout);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, [isMountedRef]);

  useEffect(() => {
    const controller = new AbortController();

    void runAuthCheck({
      controller,
      getEpoch: () => authEpochRef.current,
      setIsLoading,
      setUser
    });
    return () => {
      controller.abort();
    };
  }, [authEpochRef, setIsLoading, setUser]);

  const value = useMemo<AuthContextType>(
    () => ({
      user,
      isLoading,
      isAuthenticated: !!user,
      e2eeLockState,
      isLoggingOut,
      unlock,
      login,
      signup,
      updateAvatar,
      refreshCurrentUser,
      clearSession,
      logout
    }),
    [
      user,
      isLoading,
      e2eeLockState,
      isLoggingOut,
      unlock,
      login,
      signup,
      updateAvatar,
      refreshCurrentUser,
      clearSession,
      logout
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};
