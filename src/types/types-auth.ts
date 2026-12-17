import type { AuthenticatedUser, DbUser, User } from "./types-user";
import type { Dispatch, SetStateAction } from "react";

export type RunAuthCheckParams = {
  controller: AbortController;
  getEpoch: () => number;
  setIsLoading: Dispatch<SetStateAction<boolean>>;
  setUser: Dispatch<SetStateAction<User | null>>;
};

export type SaltResponse = { salt: string; keyVersion: 1 | 2 };

export type RegisterPayload = {
  email: string;
  username: string;
  salt: string;
  authKey: string;
  publicKey: string;
  secretKeyEncrypted: string;
};

export type ViewMode = "home" | "signin" | "signup" | "avatar";

export type ChannelStateChange = { reason?: { code?: number } | null };

export type LifecycleChannel = {
  subscribe: (listener: (message: { data: unknown }) => void) => unknown;
  unsubscribe: (listener: (message: { data: unknown }) => void) => void;
  on: (event: string, listener: (change: ChannelStateChange) => void) => void;
  off: (listener: (change: ChannelStateChange) => void) => void;
};

export type AuthBroadcastMessage = { type: "logout" };

export type UseAuthBroadcastParams = {
  hasLoggedOutRef: { current: boolean };
  setLoggingOut: (value: boolean) => void;
  clearLocalSession: () => Promise<void>;
};

export interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  e2eeLockState: E2EELockState;
  isLoggingOut: boolean;
  unlock: (password: string) => Promise<{ success: boolean; error?: string }>;
  login: (
    email: string,
    password: string,
    rememberDevice?: boolean
  ) => Promise<{ success: boolean; error?: string }>;
  signup: (
    email: string,
    username: string,
    password: string
  ) => Promise<{ success: boolean; userId?: number; error?: string }>;
  updateAvatar: (file: File) => Promise<{ success: boolean; error?: string }>;
  refreshCurrentUser: () => Promise<void>;
  clearSession: () => Promise<void>;
  logout: () => Promise<void>;
}

type E2EELockState = "unauthenticated" | "locked" | "unlocking" | "unlocked";

export interface PasswordToggleButtonProps {
  show: boolean;
  onToggle: () => void;
}

export interface SignUpFormProps {
  onSubmit: (email: string, username: string, password: string) => void;
  onSwitchToSignIn: () => void;
  isLoading?: boolean;
}

export interface SignInFormProps {
  onSubmit: (email: string, password: string, rememberDevice: boolean) => void;
  onSwitchToSignUp: () => void;
  onSwitchToSignIn?: () => void;
  isLoading?: boolean;
}

export interface AvatarFormProps {
  userId: number | null;
  onSkip: () => void;
  onUploadSuccess: () => void;
}

export interface AuthResult {
  success: boolean;
  user?: AuthenticatedUser;
  dbUser?: DbUser;
  error?: string;
}
