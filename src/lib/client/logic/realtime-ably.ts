import { KAKIOKI_CONFIG } from "@/config/kakioki-config";
import { getTabSessionId } from "@/lib/client/helpers/helper-tab-session";
import { getAuthHeaders } from "@/modules/auth/helpers/helper-auth";
import type { RealtimeClient } from "@/types/types-ably";
import Ably from "ably";

const EXPECTED_CLOSE_ERROR = /connection (closed|failed)|client is closing/i;

export function isRealtimeCloseError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error ?? "");
  return EXPECTED_CLOSE_ERROR.test(message);
}

export function ignoreRealtimeCloseError(result: unknown): void {
  void Promise.resolve(result).catch((error: unknown) => {
    if (!isRealtimeCloseError(error)) {
      console.error("Realtime operation failed:", error);
    }
  });
}

let realtimeClient: RealtimeClient | null = null;
let creatingClientPromise: Promise<RealtimeClient> | null = null;
let isRealtimeClosing = false;
let clientTabSession: string | null = null;

function resetRealtimeSingletonsFor(client: RealtimeClient): () => void {
  return () => {
    if (realtimeClient === client) {
      resetRealtimeSingletons();
    }
  };
}

function resetRealtimeSingletons() {
  realtimeClient = null;
  creatingClientPromise = null;
  isRealtimeClosing = false;
  clientTabSession = null;
}

async function createRealtimeClient(): Promise<RealtimeClient> {
  const currentTabSession =
    typeof window !== "undefined" ? getTabSessionId() : "";

  if (realtimeClient) {
    const state = realtimeClient.connection.state;
    if (
      state === "closed" ||
      state === "failed" ||
      clientTabSession !== currentTabSession
    ) {
      const staleClient = realtimeClient;
      resetRealtimeSingletons();
      if (
        staleClient.connection.state !== "closed" &&
        staleClient.connection.state !== "failed"
      ) {
        staleClient.close();
      }
    } else {
      return realtimeClient;
    }
  }

  if (!creatingClientPromise) {
    creatingClientPromise = (async () => {
      const client = new Ably.Realtime({
        authCallback: (
          _tokenParams: Ably.TokenParams,
          callback: (
            error: Ably.ErrorInfo | string | null,
            tokenRequestOrDetails:
              Ably.TokenRequest | Ably.TokenDetails | string | null
          ) => void
        ) => {
          fetch("/api/security", {
            method: "POST",
            headers: getAuthHeaders()
          })
            .then((res) => {
              if (!res.ok) {
                callback(`Ably auth failed: ${res.status}`, null);
                return;
              }
              return res.json();
            })
            .then((tokenRequest) => {
              if (tokenRequest) {
                callback(null, tokenRequest as Ably.TokenRequest);
              }
            })
            .catch((err: unknown) => {
              callback(
                err instanceof Error ? err.message : String(err ?? ""),
                null
              );
            });
        },
        closeOnUnload: false
      });
      client.connection.once("closed", resetRealtimeSingletonsFor(client));
      client.connection.once("failed", resetRealtimeSingletonsFor(client));
      clientTabSession = currentTabSession;
      realtimeClient = client;
      isRealtimeClosing = false;
      return client;
    })();
  }

  return creatingClientPromise;
}

export async function getRealtimeClient(): Promise<RealtimeClient> {
  return createRealtimeClient();
}

export function closeRealtimeClient(): void {
  if (isRealtimeClosing) {
    return;
  }
  const client = realtimeClient;
  if (!client) {
    resetRealtimeSingletons();
    return;
  }
  if (
    client.connection.state === "closed" ||
    client.connection.state === "failed"
  ) {
    resetRealtimeSingletons();
    return;
  }
  isRealtimeClosing = true;
  creatingClientPromise = null;
  realtimeClient = null;
  clientTabSession = null;
  try {
    client.close();
  } catch {
    resetRealtimeSingletons();
  }
}

export function isRealtimeClientClosing(): boolean {
  return isRealtimeClosing;
}

export async function reauthorizeRealtimeClient(): Promise<void> {
  const client = realtimeClient;
  if (!client) return;
  const state = client.connection.state;
  if (state === "closed" || state === "failed") return;
  await client.auth.authorize();
  if (
    client.connection.state === "closed" ||
    client.connection.state === "failed"
  ) {
    return;
  }
  if (client.connection.state !== "connected") {
    await new Promise<void>((resolve) => {
      const TIMEOUT_MS = KAKIOKI_CONFIG.transport.realtimeReauthTimeoutMs;
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        resolve();
      };
      client.connection.once("connected", finish);
      setTimeout(finish, TIMEOUT_MS);
    });
  }
}
