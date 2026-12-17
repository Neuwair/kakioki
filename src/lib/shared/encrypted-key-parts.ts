import { KAKIOKI_CONFIG } from "@/config/kakioki-config";
import type {
  DecodedEncryptedKeyParts,
  DecodedV2KeyParts,
  EncryptedKeyParts,
  V2KeyParts
} from "@/types/types-message";

const V2_VERSION = "v2";
const BASE64URL_PATTERN = /^[A-Za-z0-9_-]+$/;

function parseEncryptedKeyParts(
  encoded: string,
  errorMessage: string
): EncryptedKeyParts {
  const [version, rest] = encoded.split(":");
  if (!version || !rest) {
    throw new Error(errorMessage);
  }
  const parts = rest.split(".");
  if (parts.length !== 3) {
    throw new Error(errorMessage);
  }
  return {
    version,
    salt: parts[0],
    nonce: parts[1],
    ciphertext: parts[2]
  };
}

export function decodeEncryptedKeyParts(
  encoded: string,
  errorMessage: string,
  decodeBase64: (value: string) => Uint8Array
): DecodedEncryptedKeyParts {
  const parts = parseEncryptedKeyParts(encoded, errorMessage);
  return {
    version: parts.version,
    salt: decodeBase64(parts.salt),
    nonce: decodeBase64(parts.nonce),
    ciphertext: decodeBase64(parts.ciphertext)
  };
}

function parseV2KeyParts(encoded: string, errorMessage: string): V2KeyParts {
  const [version, rest] = encoded.split(":");
  if (version !== V2_VERSION || !rest) {
    throw new Error(errorMessage);
  }
  const parts = rest.split(".");
  if (parts.length !== 2) {
    throw new Error(errorMessage);
  }
  const [nonce, ciphertext] = parts;
  if (!nonce || !ciphertext) {
    throw new Error(errorMessage);
  }
  return { version, nonce, ciphertext };
}

export function decodeV2KeyParts(
  encoded: string,
  errorMessage: string,
  decodeBase64: (value: string) => Uint8Array
): DecodedV2KeyParts {
  const parts = parseV2KeyParts(encoded, errorMessage);
  return {
    version: parts.version,
    nonce: decodeBase64(parts.nonce),
    ciphertext: decodeBase64(parts.ciphertext)
  };
}

function decodeBase64Url(encoded: string): Uint8Array {
  const normalized = encoded.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized + "=".repeat((4 - (normalized.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function isBase64UrlOfByteLength(
  encoded: unknown,
  expectedBytes: number
): encoded is string {
  if (typeof encoded !== "string" || encoded.length === 0) {
    return false;
  }
  if (!BASE64URL_PATTERN.test(encoded)) {
    return false;
  }
  try {
    return decodeBase64Url(encoded).length === expectedBytes;
  } catch {
    return false;
  }
}

export function isWellFormedV2Key(encoded: unknown): encoded is string {
  if (typeof encoded !== "string") {
    return false;
  }
  try {
    const parts = parseV2KeyParts(encoded, "Malformed v2 key");
    return (
      isBase64UrlOfByteLength(
        parts.nonce,
        KAKIOKI_CONFIG.encryption.nonceLength
      ) &&
      isBase64UrlOfByteLength(
        parts.ciphertext,
        KAKIOKI_CONFIG.account.secretKeyCiphertextLength
      )
    );
  } catch {
    return false;
  }
}

export function isPublicKey32(encoded: unknown): encoded is string {
  return isBase64UrlOfByteLength(encoded, KAKIOKI_CONFIG.encryption.keyLength);
}

export function isAuthKey32(encoded: unknown): encoded is string {
  return isBase64UrlOfByteLength(encoded, KAKIOKI_CONFIG.encryption.keyLength);
}

export function isSalt(encoded: unknown): encoded is string {
  return isBase64UrlOfByteLength(encoded, KAKIOKI_CONFIG.account.saltLength);
}
