import { deriveCredentialKeys } from "@/lib/client/e2e/e2ee-key-derivation";
import { clearStoredPrivateKey } from "@/lib/client/helpers/helper-libsodium";
import { clearRememberedPrivateKey } from "@/lib/client/store/remembered-key-store";
import { sessionKey } from "@/lib/client/helpers/helper-tab-session";
import type { User } from "@/types/types-media";
import type { Dispatch, SetStateAction } from "react";
import { initializeAuthSession, persistRememberedKey } from "./auth-e2ee";
import type { RegisterPayload, SaltResponse } from "@/types/types-auth";

export function persistAuthSession(user: User) {
  const storedUser = { ...user };
  delete storedUser.secretKeyEncrypted;
  sessionStorage.setItem(sessionKey("user"), JSON.stringify(storedUser));
}

export async function clearAuthState(
  setUser: Dispatch<SetStateAction<User | null>>
) {
  setUser(null);
  sessionStorage.removeItem(sessionKey("user"));
  clearStoredPrivateKey();
  await clearRememberedPrivateKey();
}

export async function refreshUser(
  signal?: AbortSignal
): Promise<
  | { success: true; user: User }
  | { success: false; error: "unauthorized" | "server" | "network" }
> {
  try {
    const response = await fetch("/api/auth/me", {
      method: "POST",
      credentials: "same-origin",
      signal
    });

    if (response.status >= 500) {
      return { success: false, error: "server" };
    }

    if (response.status === 200) {
      const data = await response.json();
      if (data?.success && data?.user) {
        return { success: true, user: data.user };
      }
      if (data?.success && data?.user === null) {
        return { success: false, error: "unauthorized" };
      }
      return { success: false, error: "server" };
    }

    return { success: false, error: "server" };
  } catch (err) {
    if (
      signal?.aborted ||
      (err instanceof Error && err.name === "AbortError")
    ) {
      return { success: false, error: "network" };
    }
    const errMsg = err instanceof Error ? err.message : String(err ?? "");
    if (!/NetworkError|Failed to fetch|Load failed/i.test(errMsg)) {
      console.error("refreshUser error:", err);
    }
    return { success: false, error: "network" };
  }
}

export async function fetchSalt(
  email: string
): Promise<{ success: boolean; salt?: string; keyVersion?: 1 | 2 }> {
  try {
    const response = await fetch(
      `/api/auth/salt?email=${encodeURIComponent(email)}`,
      { method: "GET" }
    );
    const data = (await response.json()) as SaltResponse & { error?: string };
    if (!response.ok || typeof data.salt !== "string") {
      return { success: false };
    }
    return { success: true, salt: data.salt, keyVersion: data.keyVersion };
  } catch (err) {
    console.error("fetchSalt error:", err);
    return { success: false };
  }
}

async function postJson(
  url: string,
  body?: unknown
): Promise<{ status: number; data: Record<string, unknown> | null }> {
  const response = await fetch(url, {
    method: "POST",
    headers:
      body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  let data: Record<string, unknown> | null = null;
  try {
    data = (await response.json()) as Record<string, unknown>;
  } catch {
    data = null;
  }
  return { status: response.status, data };
}

async function postAuthRequest(
  url: string,
  body: unknown,
  fallbackError: string,
  logLabel: string
): Promise<{ success: boolean; user?: User; error?: string }> {
  try {
    const { status, data } = await postJson(url, body);
    if (status < 200 || status >= 300) {
      const error =
        typeof data?.error === "string" ? data.error : fallbackError;
      return { success: false, error };
    }
    return { success: true, user: data?.user as User | undefined };
  } catch (err) {
    console.error(`${logLabel} error:`, err);
    return { success: false, error: "Network error" };
  }
}

export async function loginRequest(
  email: string,
  credentials: { authKey: string } | { password: string }
): Promise<{ success: boolean; user?: User; error?: string }> {
  return postAuthRequest(
    "/api/auth/login",
    { email, ...credentials },
    "Login failed",
    "loginRequest"
  );
}

export async function loginWithDerivedAuthKey(
  email: string,
  password: string,
  salt: string
): Promise<{ success: boolean; user?: User; error?: string }> {
  const { authKey } = deriveCredentialKeys(password, salt);
  const result = await loginRequest(email, { authKey });
  if (!result.success || !result.user) {
    return { success: false, error: result.error || "Login failed" };
  }
  return { success: true, user: result.user };
}

export async function completeAuthSession(
  user: User,
  password: string,
  options: { rememberDevice?: boolean; errorMessage?: string } = {}
) {
  persistAuthSession(user);
  await initializeAuthSession(
    user,
    password,
    options.errorMessage ?? "Failed to unlock private key:"
  );
  if (options.rememberDevice !== undefined) {
    await persistRememberedKey(user, options.rememberDevice);
  }
}

export async function registerRequest(
  payload: RegisterPayload
): Promise<{ success: boolean; user?: User; error?: string }> {
  return postAuthRequest(
    "/api/auth/register",
    payload,
    "Registration failed",
    "registerRequest"
  );
}

export async function logoutRequest(): Promise<{
  success: boolean;
  status: number;
  error?: string;
}> {
  try {
    const { status, data } = await postJson("/api/auth/logout");
    return {
      success: status >= 200 && status < 300,
      status,
      error: typeof data?.error === "string" ? data.error : undefined
    };
  } catch (err) {
    console.error("logoutRequest error:", err);
    return { success: false, status: 0, error: "Network error" };
  }
}

export async function uploadAvatar(
  file: File,
  userId: number
): Promise<{ success: boolean; avatarUrl?: string; error?: string }> {
  try {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("userId", userId.toString());

    const response = await fetch("/api/auth/avatar", {
      method: "POST",
      body: formData
    });

    const data = await response.json();

    if (!response.ok) {
      return { success: false, error: data?.error || "Avatar upload failed" };
    }

    return { success: true, avatarUrl: data.avatarUrl };
  } catch (err) {
    console.error("uploadAvatar error:", err);
    return { success: false, error: "Network error" };
  }
}
