"use client";

import {
  getE2EELockState,
  subscribeE2EELockState,
  type E2EELockState
} from "@/lib/client/helpers/helper-libsodium";
import { useSyncExternalStore } from "react";

const getServerSnapshot = (): E2EELockState => "unauthenticated";

export function useE2EELockState(): E2EELockState {
  return useSyncExternalStore(
    subscribeE2EELockState,
    getE2EELockState,
    getServerSnapshot
  );
}
