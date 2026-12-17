"use client";

import { useCallback } from "react";
import {
  completeAuthSession,
  fetchSalt,
  loginRequest,
  loginWithDerivedAuthKey,
  logoutRequest,
  refreshUser,
  registerRequest
} from "@/modules/auth/lib/auth-session";
import {
  migrateLegacyAccount,
  unlockPrivateKey
} from "@/modules/auth/lib/auth-e2ee";
import {
  deriveCredentialKeys,
  generateKeyPair,
  generateSalt,
  wrapPrivateKey
} from "@/lib/client/e2e/e2ee-key-derivation";
import { closeRealtimeClient } from "@/lib/client/logic/realtime-ably";
import type { User } from "@/types/types-user";

export function useAuthMutations({
  user,
  setUser,
  setIsLoading,
  bumpAuthEpoch,
  setLoggingOut,
  clearLocalSession,
  leavePresence,
  broadcastLogout,
  hasLoggedOutRef
}: {
  user: User | null;
  setUser: React.Dispatch<React.SetStateAction<User | null>>;
  setIsLoading: React.Dispatch<React.SetStateAction<boolean>>;
  bumpAuthEpoch: () => void;
  setLoggingOut: (value: boolean) => void;
  clearLocalSession: () => Promise<void>;
  leavePresence: () => Promise<void>;
  broadcastLogout: () => void;
  hasLoggedOutRef: React.RefObject<boolean>;
}) {
  const unlock = useCallback(
    async (password: string): Promise<{ success: boolean; error?: string }> => {
      return unlockPrivateKey(user, password);
    },
    [user]
  );

  const login = useCallback(
    async (email: string, password: string, rememberDevice = true) => {
      bumpAuthEpoch();
      setIsLoading(true);
      try {
        const finishLogin = async (nextUser: User) => {
          await completeAuthSession(nextUser, password, { rememberDevice });
          setUser(nextUser);
          return { success: true };
        };

        const saltInfo = await fetchSalt(email);
        if (!saltInfo.success || !saltInfo.salt) {
          return { success: false, error: "Login failed" };
        }

        if (saltInfo.keyVersion === 2) {
          const result = await loginWithDerivedAuthKey(
            email,
            password,
            saltInfo.salt
          );
          if (!result.success || !result.user) {
            return { success: false, error: result.error };
          }
          return finishLogin(result.user);
        }

        const legacyResult = await loginRequest(email, { password });
        if (!legacyResult.success || !legacyResult.user) {
          return {
            success: false,
            error: legacyResult.error || "Login failed"
          };
        }

        const migration = await migrateLegacyAccount(
          password,
          legacyResult.user.secretKeyEncrypted,
          legacyResult.user.publicKey
        );
        if (!migration.success) {
          return {
            success: false,
            error: migration.error || "Migration failed"
          };
        }

        if (migration.migrated === false) {
          const retrySalt = await fetchSalt(email);
          if (
            !retrySalt.success ||
            !retrySalt.salt ||
            retrySalt.keyVersion !== 2
          ) {
            return { success: false, error: "Login failed" };
          }
          const retry = await loginWithDerivedAuthKey(
            email,
            password,
            retrySalt.salt
          );
          if (!retry.success || !retry.user) {
            return { success: false, error: retry.error };
          }
          return finishLogin(retry.user);
        }

        const refreshed = await refreshUser();
        if (!refreshed.success) {
          return { success: false, error: "Login failed" };
        }
        return finishLogin(refreshed.user);
      } catch (error) {
        console.error("Login error:", error);
        return { success: false, error: "An unexpected error occurred" };
      } finally {
        setIsLoading(false);
      }
    },
    [bumpAuthEpoch, setIsLoading, setUser]
  );

  const signup = useCallback(
    async (email: string, username: string, password: string) => {
      bumpAuthEpoch();
      setIsLoading(true);
      try {
        const salt = generateSalt();
        const { authKey, kek } = deriveCredentialKeys(password, salt);
        const keyPair = await generateKeyPair();
        const secretKeyEncrypted = wrapPrivateKey(keyPair.privateKey, kek);

        const result = await registerRequest({
          email,
          username,
          salt,
          authKey,
          publicKey: keyPair.publicKey,
          secretKeyEncrypted
        });
        if (!result.success || !result.user) {
          return {
            success: false,
            error: result.error || "Registration failed"
          };
        }

        setUser(result.user);
        await completeAuthSession(result.user, password, {
          errorMessage: "Failed to unlock private key after signup:"
        });

        return { success: true, userId: result.user.id };
      } catch (error) {
        console.error("Registration error:", error);
        return { success: false, error: "An unexpected error occurred" };
      } finally {
        setIsLoading(false);
      }
    },
    [bumpAuthEpoch, setIsLoading, setUser]
  );

  const clearSession = useCallback(async () => {
    const result = await logoutRequest();
    if (!result.success && result.status !== 401) {
      throw new Error(
        result.error || `Logout failed with status ${result.status}`
      );
    }
    await clearLocalSession();
  }, [clearLocalSession]);

  const logout = useCallback(async () => {
    if (hasLoggedOutRef.current) return;
    hasLoggedOutRef.current = true;
    setLoggingOut(true);

    try {
      await leavePresence();
    } catch (presenceError) {
      console.error("Failed to leave presence during logout:", presenceError);
    }

    try {
      await clearSession();
    } catch (error) {
      console.error("Failed to revoke session during logout:", error);
      hasLoggedOutRef.current = false;
      setLoggingOut(false);
      return;
    }

    closeRealtimeClient();
    broadcastLogout();

    if (typeof window !== "undefined") {
      window.location.replace("/");
    }
  }, [
    broadcastLogout,
    clearSession,
    leavePresence,
    setLoggingOut,
    hasLoggedOutRef
  ]);

  return {
    unlock,
    login,
    signup,
    clearSession,
    logout
  };
}
