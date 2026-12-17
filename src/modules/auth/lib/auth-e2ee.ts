import {
  deriveCredentialKeys,
  generateKeyPair,
  generateSalt,
  getSodiumClient,
  toBase64Url,
  unwrapLegacyPrivateKey,
  wrapPrivateKey
} from "@/lib/client/e2e/e2ee-key-derivation";
import {
  cachePublicKey,
  ensurePrivateKey,
  ensurePrivateKeyAvailable,
  getE2EELockState,
  restorePrivateKey
} from "@/lib/client/helpers/helper-libsodium";
import {
  clearRememberedPrivateKey,
  loadRememberedPrivateKey,
  saveRememberedPrivateKey
} from "@/lib/client/store/remembered-key-store";
import type { User } from "@/types/types-media";

export async function initializeAuthSession(
  user: User,
  password: string,
  privateKeyErrorMessage: string
) {
  if (user.publicKey) {
    await cachePublicKey(user.publicKey);
  }
  if (user.secretKeyEncrypted && user.authSalt) {
    try {
      await ensurePrivateKey(password, user.authSalt, user.secretKeyEncrypted);
    } catch (keyError) {
      console.error(privateKeyErrorMessage, keyError);
    }
  }
}

export async function persistRememberedKey(
  user: User,
  rememberDevice: boolean
) {
  if (!rememberDevice) {
    await clearRememberedPrivateKey();
    return;
  }
  try {
    if (getE2EELockState() !== "unlocked") {
      return;
    }
    const privateKey = await ensurePrivateKeyAvailable();
    await saveRememberedPrivateKey(user.id, privateKey);
  } catch {
    return;
  }
}

export async function restoreRememberedPrivateKey(user: User) {
  if (!user.secretKeyEncrypted) {
    await clearRememberedPrivateKey();
    return;
  }
  try {
    const remembered = await loadRememberedPrivateKey();
    if (!remembered) {
      return;
    }
    if (remembered.userId !== user.id || !user.publicKey) {
      await clearRememberedPrivateKey();
      return;
    }
    const sodium = await getSodiumClient();
    const derivedPublicKey = toBase64Url(
      sodium.crypto_scalarmult_base(remembered.privateKey)
    );
    if (derivedPublicKey !== user.publicKey) {
      await clearRememberedPrivateKey();
      return;
    }
    await restorePrivateKey(remembered.privateKey);
  } catch (error) {
    console.error("Failed to restore remembered private key:", error);
    await clearRememberedPrivateKey();
  }
}

export async function migrateLegacyAccount(
  password: string,
  secretKeyEncrypted: string | undefined,
  existingPublicKey: string | undefined
): Promise<{
  success: boolean;
  migrated?: boolean;
  user?: User;
  error?: string;
}> {
  const salt = generateSalt();
  const { authKey, kek } = deriveCredentialKeys(password, salt);

  let privateKey: Uint8Array;
  let publicKey = existingPublicKey;
  if (secretKeyEncrypted) {
    privateKey = await unwrapLegacyPrivateKey(secretKeyEncrypted, password);
  } else {
    const generated = await generateKeyPair();
    privateKey = generated.privateKey;
    publicKey = generated.publicKey;
  }

  const wrapped = wrapPrivateKey(privateKey, kek);

  try {
    const response = await fetch("/api/auth/migrate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        authKey,
        salt,
        publicKey,
        secretKeyEncrypted: wrapped
      })
    });
    const data = await response.json();
    if (!response.ok) {
      return { success: false, error: data?.error || "Migration failed" };
    }
    return {
      success: true,
      migrated: data?.migrated === true,
      user: data?.user
    };
  } catch (err) {
    console.error("migrateLegacyAccount error:", err);
    return { success: false, error: "Network error" };
  }
}

export async function unlockPrivateKey(
  user: User | null,
  password: string
): Promise<{ success: boolean; error?: string }> {
  if (!user?.secretKeyEncrypted || !user?.authSalt) {
    return { success: false, error: "Account is not E2EE-enabled" };
  }
  try {
    await ensurePrivateKey(password, user.authSalt, user.secretKeyEncrypted);
    return { success: true };
  } catch (keyError) {
    console.error("Failed to unlock private key:", keyError);
    return { success: false, error: "Incorrect password" };
  }
}
