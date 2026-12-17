import {
  cachePublicKey,
  clearStoredPrivateKey,
  syncE2EELockState
} from "@/lib/client/helpers/helper-libsodium";
import { clearRememberedPrivateKey } from "@/lib/client/store/remembered-key-store";
import { closeRealtimeClient } from "@/lib/client/logic/realtime-ably";
import { sessionKey } from "@/lib/client/helpers/helper-tab-session";
import {
  clearAuthState,
  persistAuthSession,
  refreshUser
} from "./auth-session";
import { restoreRememberedPrivateKey } from "./auth-e2ee";
import type { RunAuthCheckParams } from "@/types/types-auth";
import type { User } from "@/types/types-user";

export async function runAuthCheck({
  controller,
  getEpoch,
  setIsLoading,
  setUser
}: RunAuthCheckParams) {
  const startEpoch = getEpoch();
  try {
    const storedUser = sessionStorage.getItem(sessionKey("user"));
    const parsedUser = storedUser ? (JSON.parse(storedUser) as User) : null;
    if (parsedUser) {
      setUser(parsedUser);
      if (parsedUser?.publicKey) {
        await cachePublicKey(parsedUser.publicKey);
      }
    }

    const result = await refreshUser(controller.signal);
    if (controller.signal.aborted || getEpoch() !== startEpoch) {
      return;
    }
    if (result.success) {
      if (parsedUser && parsedUser.id !== result.user.id) {
        clearStoredPrivateKey();
        await clearRememberedPrivateKey();
      }
      setUser(result.user);
      persistAuthSession(result.user);
      if (result.user.publicKey) {
        await cachePublicKey(result.user.publicKey);
      }
      await restoreRememberedPrivateKey(result.user);
      syncE2EELockState(result.user.secretKeyEncrypted);
    } else if (result.error === "unauthorized") {
      await clearAuthState(setUser);
      if (parsedUser) {
        closeRealtimeClient();
      }
    }
  } catch (error) {
    console.error("Authentication check failed:", error);
  } finally {
    if (!controller.signal.aborted) {
      setIsLoading(false);
    }
  }
}
