import sodium from "libsodium-wrappers-sumo";
import {
  decodeEncryptedKeyParts,
  decodeV2KeyParts
} from "@/lib/shared/encrypted-key-parts";
import { pwhashMemLimit, pwhashOpsLimit } from "@/lib/shared/e2e-crypto";

const MASTER_KEY_BYTES = 32;
const SALT_BYTES = 16;
const AUTH_SUBKEY_ID = 1;
const KEK_SUBKEY_ID = 2;
const AUTH_CONTEXT = "kakiokiA";
const KEK_CONTEXT = "kakiokiK";
const V2_PREFIX = "v2";

let ready: Promise<typeof sodium> | null = null;

export async function getSodiumClient() {
  if (!ready) {
    ready = sodium.ready.then(() => sodium);
  }
  return ready;
}

export function toBase64Url(bytes: Uint8Array): string {
  return sodium.to_base64(bytes, sodium.base64_variants.URLSAFE_NO_PADDING);
}

export function fromBase64Url(value: string): Uint8Array {
  return sodium.from_base64(value, sodium.base64_variants.URLSAFE_NO_PADDING);
}

export function generateSalt(): string {
  return toBase64Url(sodium.randombytes_buf(SALT_BYTES));
}

export function deriveMasterKey(password: string, salt: string): Uint8Array {
  return sodium.crypto_pwhash(
    MASTER_KEY_BYTES,
    password,
    fromBase64Url(salt),
    pwhashOpsLimit(),
    pwhashMemLimit(),
    sodium.crypto_pwhash_ALG_DEFAULT
  );
}

export function deriveAuthKey(masterKey: Uint8Array): Uint8Array {
  return sodium.crypto_kdf_derive_from_key(
    MASTER_KEY_BYTES,
    AUTH_SUBKEY_ID,
    AUTH_CONTEXT,
    masterKey
  );
}

export function deriveKEK(masterKey: Uint8Array): Uint8Array {
  return sodium.crypto_kdf_derive_from_key(
    MASTER_KEY_BYTES,
    KEK_SUBKEY_ID,
    KEK_CONTEXT,
    masterKey
  );
}

export function deriveCredentialKeys(
  password: string,
  salt: string
): { authKey: string; kek: Uint8Array } {
  const masterKey = deriveMasterKey(password, salt);
  return {
    authKey: toBase64Url(deriveAuthKey(masterKey)),
    kek: deriveKEK(masterKey)
  };
}

export async function generateKeyPair(): Promise<{
  publicKey: string;
  privateKey: Uint8Array;
}> {
  await getSodiumClient();
  const keyPair = sodium.crypto_box_keypair();
  return {
    publicKey: toBase64Url(keyPair.publicKey),
    privateKey: keyPair.privateKey
  };
}

export function wrapPrivateKey(
  privateKey: Uint8Array,
  kek: Uint8Array
): string {
  const nonce = sodium.randombytes_buf(sodium.crypto_secretbox_NONCEBYTES);
  const ciphertext = sodium.crypto_secretbox_easy(privateKey, nonce, kek);
  return `${V2_PREFIX}:${toBase64Url(nonce)}.${toBase64Url(ciphertext)}`;
}

export function unwrapPrivateKey(wrapped: string, kek: Uint8Array): Uint8Array {
  const { nonce, ciphertext } = decodeV2KeyParts(
    wrapped,
    "Invalid encrypted private key payload",
    fromBase64Url
  );
  const decrypted = sodium.crypto_secretbox_open_easy(ciphertext, nonce, kek);
  if (!decrypted) {
    throw new Error("Unable to decrypt private key");
  }
  return decrypted;
}

export function deriveLegacyWrapKey(
  password: string,
  salt: string
): Uint8Array {
  return sodium.crypto_pwhash(
    sodium.crypto_secretbox_KEYBYTES,
    password,
    fromBase64Url(salt),
    pwhashOpsLimit(),
    pwhashMemLimit(),
    sodium.crypto_pwhash_ALG_DEFAULT
  );
}

export function deriveSharedKeyFromKeys(
  selfPrivateKey: Uint8Array,
  selfPublicKey: Uint8Array,
  peerPublicKey: Uint8Array,
  isClient: boolean
): Uint8Array {
  const { sharedRx, sharedTx } = isClient
    ? sodium.crypto_kx_client_session_keys(
        selfPublicKey,
        selfPrivateKey,
        peerPublicKey
      )
    : sodium.crypto_kx_server_session_keys(
        selfPublicKey,
        selfPrivateKey,
        peerPublicKey
      );
  const firstSegment = isClient ? sharedTx : sharedRx;
  const secondSegment = isClient ? sharedRx : sharedTx;
  const combined = new Uint8Array(firstSegment.length + secondSegment.length);
  combined.set(firstSegment);
  combined.set(secondSegment, firstSegment.length);
  return sodium.crypto_generichash(
    sodium.crypto_secretbox_KEYBYTES,
    combined,
    null
  );
}

export async function unwrapLegacyPrivateKey(
  encoded: string,
  password: string
): Promise<Uint8Array> {
  await getSodiumClient();
  const { salt, nonce, ciphertext } = decodeEncryptedKeyParts(
    encoded,
    "Invalid encrypted key payload",
    fromBase64Url
  );
  const key = deriveLegacyWrapKey(password, toBase64Url(salt));
  const decrypted = sodium.crypto_secretbox_open_easy(ciphertext, nonce, key);
  if (!decrypted) {
    throw new Error("Unable to decrypt private key");
  }
  return decrypted;
}
