import { KAKIOKI_CONFIG } from "@/config/kakioki-config";
import type { AuthenticatedUser, TokenIdentity } from "@/types/types-user";
import { createHash, randomUUID } from "crypto";
import jwt from "jsonwebtoken";

const JWT_SECRET = process.env.JWT_SECRET;
const STACK_SECRET_SERVER_KEY = process.env.STACK_SECRET_SERVER_KEY;

function normalizePem(value: string | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return trimmed.replace(/\\n/g, "\n");
}

const JWT_PRIVATE_KEY = normalizePem(process.env.JWT_PRIVATE_KEY || undefined);
const JWT_PUBLIC_KEY = normalizePem(process.env.JWT_PUBLIC_KEY || undefined);

const JWT_ALGORITHM = JWT_PRIVATE_KEY && JWT_PUBLIC_KEY ? "RS256" : "HS256";

function getJwtSecretOrThrow(): string {
  if (JWT_ALGORITHM === "RS256") {
    if (!JWT_PRIVATE_KEY) throw new Error("JWT_PRIVATE_KEY must be set");
    return JWT_PRIVATE_KEY;
  }
  const resolved = resolveHmacSecret();
  if (!resolved) throw new Error("JWT secret source must be set");
  return resolved;
}

function ensureJwtSecretForProduction(): void {
  if (process.env.NODE_ENV === "production") {
    if (JWT_ALGORITHM === "RS256") {
      if (!JWT_PRIVATE_KEY || !JWT_PUBLIC_KEY)
        throw new Error(
          "JWT_PRIVATE_KEY and JWT_PUBLIC_KEY must be set in production"
        );
    } else {
      const resolved = resolveHmacSecret();
      if (!resolved)
        throw new Error("JWT secret source must be configured in production");
    }
  }
}

function ensureFakeSaltSecretForProduction(): void {
  if (process.env.NODE_ENV !== "production") {
    return;
  }
  const secret = process.env.FAKE_SALT_SECRET;
  if (!secret || secret.trim().length === 0) {
    throw new Error("FAKE_SALT_SECRET must be set in production");
  }
}

function getFakeSaltSecret(): string {
  const secret = process.env.FAKE_SALT_SECRET;
  if (!secret || secret.trim().length === 0) {
    throw new Error("FAKE_SALT_SECRET is not configured");
  }
  return secret;
}

export function generateToken(user: TokenIdentity, sessionId?: string): string {
  const payload: Record<string, unknown> = {
    id: user.id,
    userId: user.userId,
    jti: sessionId ?? randomUUID()
  };
  if (JWT_ALGORITHM === "RS256") {
    if (!JWT_PRIVATE_KEY) throw new Error("JWT_PRIVATE_KEY must be set");
    return jwt.sign(payload, JWT_PRIVATE_KEY, {
      expiresIn: KAKIOKI_CONFIG.auth.cookieMaxAgeSeconds,
      algorithm: JWT_ALGORITHM as unknown as jwt.Algorithm
    });
  }
  const secret = getJwtSecretOrThrow();
  return jwt.sign(payload, secret, {
    expiresIn: KAKIOKI_CONFIG.auth.cookieMaxAgeSeconds,
    algorithm: JWT_ALGORITHM as unknown as jwt.Algorithm
  });
}

function normalizeSecret(secret: string): string {
  const trimmed = secret.trim();
  if (trimmed.length >= KAKIOKI_CONFIG.auth.jwtSecretMinLength) return trimmed;
  return createHash("sha256").update(trimmed).digest("hex");
}

function resolveRawHmacSecret(): string | null {
  if (typeof JWT_SECRET === "string" && JWT_SECRET.trim().length > 0)
    return JWT_SECRET;
  if (
    typeof STACK_SECRET_SERVER_KEY === "string" &&
    STACK_SECRET_SERVER_KEY.trim().length > 0
  )
    return STACK_SECRET_SERVER_KEY;
  return null;
}

function resolveHmacSecret(): string | null {
  const rawSecret = resolveRawHmacSecret();
  if (!rawSecret) return null;
  if (
    process.env.NODE_ENV === "production" &&
    rawSecret.trim().length < KAKIOKI_CONFIG.auth.jwtSecretMinLength
  ) {
    throw new Error(
      `JWT secret must be at least ${KAKIOKI_CONFIG.auth.jwtSecretMinLength} characters in production`
    );
  }
  return normalizeSecret(rawSecret);
}

type JwtPayloadLike = Record<string, unknown>;

export function verifyToken(token: string): AuthenticatedUser | null {
  try {
    const verificationKey =
      JWT_ALGORITHM === "RS256" ? JWT_PUBLIC_KEY : getJwtSecretOrThrow();
    if (!verificationKey) return null;

    const decodedRaw = jwt.verify(token, verificationKey, {
      algorithms: [JWT_ALGORITHM]
    }) as unknown;
    if (!decodedRaw || typeof decodedRaw !== "object") return null;
    const decoded = decodedRaw as JwtPayloadLike;
    if (
      (typeof decoded.id === "number" || typeof decoded.id === "string") &&
      typeof decoded.userId === "string" &&
      typeof decoded.jti === "string"
    ) {
      return {
        id: Number(decoded.id),
        userId: decoded.userId,
        sessionId: decoded.jti
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function getBearerToken(request: {
  headers: { get: (k: string) => string | null };
}): string | null {
  const authHeader = request.headers.get("authorization");
  if (!authHeader || !authHeader.startsWith("Bearer ")) return null;
  const token = authHeader.substring(7);
  return token.length > 0 ? token : null;
}

export { ensureFakeSaltSecretForProduction, ensureJwtSecretForProduction };

export { getFakeSaltSecret };

export type { AuthenticatedUser };
