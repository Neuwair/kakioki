import { UserRepository } from "@/lib";
import { AUTH_COOKIE_NAME } from "@/lib/server/auth/session-cookie";
import { AuthSessionRepository } from "@/lib/server/repositories/repo-auth-session";
import {
  AuthenticatedUser,
  ensureFakeSaltSecretForProduction,
  ensureJwtSecretForProduction,
  getBearerToken,
  verifyToken
} from "@/lib/server/security/token/token-logic";
import { DbUser } from "@/types/types-user";
import type { AuthResult } from "@/types/types-auth";
import { NextRequest } from "next/server";
import { checkOrigin } from "@/lib/server/security/origin-check";

ensureJwtSecretForProduction();
ensureFakeSaltSecretForProduction();

export async function authenticateRequest(
  request: NextRequest,
  userRepository?: UserRepository
): Promise<AuthResult> {
  const originError = checkOrigin(request);
  if (originError) {
    return { success: false, error: "Invalid Origin" };
  }

  const token =
    getBearerToken(request) ?? request.cookies.get(AUTH_COOKIE_NAME)?.value;
  if (!token)
    return {
      success: false,
      error: "Missing authentication token or cookie"
    };

  const decoded = verifyToken(token);
  if (!decoded) return { success: false, error: "Invalid or expired token" };

  const repo = userRepository || new UserRepository();
  const user = await repo.findById(decoded.id);

  if (!user) return { success: false, error: "User not found" };
  if (
    !decoded.sessionId ||
    !(await new AuthSessionRepository().isActive(decoded.sessionId, user.id))
  ) {
    return { success: false, error: "Invalid or revoked session" };
  }

  return {
    success: true,
    user: {
      id: user.id,
      userId: user.user_id,
      sessionId: decoded.sessionId
    },
    dbUser: user
  };
}

export async function requireAuth(
  request: NextRequest
): Promise<{ user: AuthenticatedUser } | Response> {
  let authResult: AuthResult;
  try {
    authResult = await authenticateRequest(request);
  } catch (error) {
    console.error("Authentication error:", error);
    return new Response(JSON.stringify({ error: "Internal server error" }), {
      status: 500,
      headers: { "Content-Type": "application/json" }
    });
  }

  if (!authResult.success || !authResult.user) {
    return new Response(
      JSON.stringify({ error: authResult.error || "Unauthorized" }),
      { status: 401, headers: { "Content-Type": "application/json" } }
    );
  }

  return { user: authResult.user };
}

export async function requireAuthenticatedUser(
  request: NextRequest
): Promise<AuthenticatedUser | Response> {
  const authResult = await requireAuth(request);
  return authResult instanceof Response ? authResult : authResult.user;
}
