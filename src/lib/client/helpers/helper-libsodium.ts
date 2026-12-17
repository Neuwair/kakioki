import {
  deriveKEK,
  deriveMasterKey,
  deriveSharedKeyFromKeys,
  getSodiumClient,
  unwrapPrivateKey
} from "@/lib/client/e2e/e2ee-key-derivation";

let cachedPrivateKey: Uint8Array | null = null;
const sharedKeyCache = new Map<string, Uint8Array>();
let cachedPublicKeyEncoded: string | null = null;
let cachedPublicKeyBytes: Uint8Array | null = null;

export type E2EELockState = "unauthenticated" | "locked" | "unlocked";

export class E2EELockedError extends Error {
  constructor(message = "Private key is locked") {
    super(message);
    this.name = "E2EELockedError";
  }
}

let e2eeLockState: E2EELockState = "unauthenticated";
const e2eeLockStateListeners = new Set<(state: E2EELockState) => void>();
const unlockWaiters: Array<() => void> = [];

export function getE2EELockState(): E2EELockState {
  return e2eeLockState;
}

export function subscribeE2EELockState(
  listener: (state: E2EELockState) => void
): () => void {
  e2eeLockStateListeners.add(listener);
  return () => {
    e2eeLockStateListeners.delete(listener);
  };
}

function setE2EELockState(next: E2EELockState) {
  if (e2eeLockState === next) {
    return;
  }
  e2eeLockState = next;
  for (const listener of e2eeLockStateListeners) {
    try {
      listener(e2eeLockState);
    } catch (error) {
      console.error("E2EE lock state listener error:", error);
    }
  }
}

export function syncE2EELockState(
  secretKeyEncrypted?: string | null
): E2EELockState {
  const next: E2EELockState = cachedPrivateKey
    ? "unlocked"
    : secretKeyEncrypted
      ? "locked"
      : "unauthenticated";
  setE2EELockState(next);
  return next;
}

function waitForUnlock(): Promise<void> {
  if (cachedPrivateKey) {
    return Promise.resolve();
  }
  return new Promise<void>((resolve) => {
    unlockWaiters.push(resolve);
  });
}

function notifyUnlocked() {
  const waiters = unlockWaiters.splice(0, unlockWaiters.length);
  for (const resolve of waiters) {
    resolve();
  }
}

async function storePrivateKey(privateKey: Uint8Array) {
  cachedPrivateKey = new Uint8Array(privateKey);
  cachedPublicKeyEncoded = null;
  cachedPublicKeyBytes = null;
  setE2EELockState("unlocked");
  notifyUnlocked();
}

export async function restorePrivateKey(privateKey: Uint8Array): Promise<void> {
  await storePrivateKey(privateKey);
}

export function clearStoredPrivateKey() {
  cachedPrivateKey = null;
  cachedPublicKeyEncoded = null;
  cachedPublicKeyBytes = null;
  sharedKeyCache.clear();
  unlockWaiters.splice(0, unlockWaiters.length);
  setE2EELockState("unauthenticated");
}

async function getStoredPrivateKey(): Promise<Uint8Array | null> {
  return cachedPrivateKey;
}

export async function ensurePrivateKey(
  password: string,
  authSalt: string,
  secretKeyEncrypted: string
): Promise<Uint8Array> {
  const existing = await getStoredPrivateKey();
  if (existing) {
    return existing;
  }
  await getSodiumClient();
  const masterKey = deriveMasterKey(password, authSalt);
  const kek = deriveKEK(masterKey);
  const decrypted = unwrapPrivateKey(secretKeyEncrypted, kek);
  await storePrivateKey(decrypted);
  return decrypted;
}

export async function cachePublicKey(publicKey: string) {
  const sodium = await getSodiumClient();
  cachedPublicKeyEncoded = publicKey;
  cachedPublicKeyBytes = sodium.from_base64(
    publicKey,
    sodium.base64_variants.URLSAFE_NO_PADDING
  );
}

export async function ensurePrivateKeyAvailable(): Promise<Uint8Array> {
  const privateKey = await getStoredPrivateKey();
  if (privateKey) {
    return privateKey;
  }
  if (e2eeLockState === "locked") {
    await waitForUnlock();
    const unlocked = await getStoredPrivateKey();
    if (unlocked) {
      return unlocked;
    }
  }
  throw new E2EELockedError();
}

function createSharedKeyCacheKey(
  selfId: number,
  friendId: number,
  selfPublicKey: string,
  friendPublicKey: string
) {
  return `${selfId}:${friendId}:${selfPublicKey}:${friendPublicKey}`;
}

function resolveSelfPublicKey(
  sodium: Awaited<ReturnType<typeof getSodiumClient>>,
  privateKey: Uint8Array,
  provided?: string
) {
  if (provided) {
    if (cachedPublicKeyEncoded === provided && cachedPublicKeyBytes) {
      return { encoded: cachedPublicKeyEncoded, bytes: cachedPublicKeyBytes };
    }
    try {
      const decoded = sodium.from_base64(
        provided,
        sodium.base64_variants.URLSAFE_NO_PADDING
      );
      cachedPublicKeyEncoded = provided;
      cachedPublicKeyBytes = decoded;
      return { encoded: provided, bytes: decoded };
    } catch {
      cachedPublicKeyEncoded = null;
      cachedPublicKeyBytes = null;
    }
  }
  if (cachedPublicKeyEncoded && cachedPublicKeyBytes) {
    return { encoded: cachedPublicKeyEncoded, bytes: cachedPublicKeyBytes };
  }
  const derived = sodium.crypto_scalarmult_base(privateKey);
  const encoded = sodium.to_base64(
    derived,
    sodium.base64_variants.URLSAFE_NO_PADDING
  );
  cachedPublicKeyEncoded = encoded;
  cachedPublicKeyBytes = derived;
  return { encoded, bytes: derived };
}

export async function deriveSharedKey(
  selfId: number,
  friendId: number,
  friendPublicKey: string,
  selfPublicKey?: string
): Promise<Uint8Array> {
  const privateKey = await getStoredPrivateKey();
  if (!privateKey) {
    throw new Error("Private key not available");
  }
  const sodium = await getSodiumClient();
  const { encoded: resolvedSelfPublicKey, bytes: selfPublicKeyBytes } =
    resolveSelfPublicKey(sodium, privateKey, selfPublicKey);
  const cacheKey = createSharedKeyCacheKey(
    selfId,
    friendId,
    resolvedSelfPublicKey,
    friendPublicKey
  );
  const cached = sharedKeyCache.get(cacheKey);
  if (cached) {
    return cached;
  }
  const peerKey = sodium.from_base64(
    friendPublicKey,
    sodium.base64_variants.URLSAFE_NO_PADDING
  );
  const isClient = selfId < friendId;
  const shared = deriveSharedKeyFromKeys(
    privateKey,
    selfPublicKeyBytes,
    peerKey,
    isClient
  );
  sharedKeyCache.set(cacheKey, shared);
  return shared;
}

export async function encryptTextWithSharedKey(
  sharedKey: Uint8Array,
  message: string
): Promise<{ ciphertext: string; nonce: string }> {
  const sodium = await getSodiumClient();
  const encoder = new TextEncoder();
  const nonce = sodium.randombytes_buf(sodium.crypto_secretbox_NONCEBYTES);
  const ciphertext = sodium.crypto_secretbox_easy(
    encoder.encode(message),
    nonce,
    sharedKey
  );
  return {
    ciphertext: sodium.to_base64(
      ciphertext,
      sodium.base64_variants.URLSAFE_NO_PADDING
    ),
    nonce: sodium.to_base64(nonce, sodium.base64_variants.URLSAFE_NO_PADDING)
  };
}

export async function decryptTextWithSharedKey(
  sharedKey: Uint8Array,
  ciphertext: string,
  nonce: string
): Promise<string> {
  const sodium = await getSodiumClient();
  const decoder = new TextDecoder();
  const cipherBytes = sodium.from_base64(
    ciphertext,
    sodium.base64_variants.URLSAFE_NO_PADDING
  );
  const nonceBytes = sodium.from_base64(
    nonce,
    sodium.base64_variants.URLSAFE_NO_PADDING
  );
  const decrypted = sodium.crypto_secretbox_open_easy(
    cipherBytes,
    nonceBytes,
    sharedKey
  );
  if (!decrypted) {
    throw new Error("Unable to decrypt message");
  }
  return decoder.decode(decrypted);
}
