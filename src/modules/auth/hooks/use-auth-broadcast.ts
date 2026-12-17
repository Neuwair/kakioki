"use client";

import { useCallback, useEffect, useRef } from "react";
import type {
  AuthBroadcastMessage,
  UseAuthBroadcastParams
} from "@/types/types-auth";

export function useAuthBroadcast({
  hasLoggedOutRef,
  setLoggingOut,
  clearLocalSession
}: UseAuthBroadcastParams) {
  const broadcastChannelRef = useRef<BroadcastChannel | null>(null);

  const broadcastLogout = useCallback(() => {
    if (typeof window === "undefined") return;
    const bc = new BroadcastChannel("kakioki:auth");
    bc.postMessage({ type: "logout" } satisfies AuthBroadcastMessage);
    bc.close();
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const bc = new BroadcastChannel("kakioki:auth");
    broadcastChannelRef.current = bc;
    const handleMessage = async (event: MessageEvent<AuthBroadcastMessage>) => {
      if (hasLoggedOutRef.current) return;
      if (event.data.type === "logout") {
        setLoggingOut(true);
        await clearLocalSession();
        window.location.replace("/");
      }
    };
    bc.addEventListener("message", handleMessage);
    return () => {
      bc.removeEventListener("message", handleMessage);
      bc.close();
      if (broadcastChannelRef.current === bc) {
        broadcastChannelRef.current = null;
      }
    };
  }, [clearLocalSession, hasLoggedOutRef, setLoggingOut]);

  return { broadcastLogout };
}
