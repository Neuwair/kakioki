import { randomUUID } from "node:crypto";
import { KAKIOKI_CONFIG } from "@/config/kakioki-config";
import { AuthSessionRepository } from "@/lib/server/repositories/repo-auth-session";
import { generateToken } from "@/lib/server/security/token/token-logic";
import type { TokenIdentity } from "@/types/types-user";

export async function createAuthSession(
  identity: TokenIdentity
): Promise<string> {
  const sessionId = randomUUID();
  const token = generateToken(identity, sessionId);
  await new AuthSessionRepository().create(
    sessionId,
    identity.id,
    new Date(Date.now() + KAKIOKI_CONFIG.auth.cookieMaxAgeSeconds * 1000)
  );
  return token;
}
