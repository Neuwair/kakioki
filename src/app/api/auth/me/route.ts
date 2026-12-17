import { toAuthUserResponse } from "@/lib/server/auth/helpers/auth-user-response";
import { authenticateRequest } from "@/lib/server/auth/server-auth";
import {
  AUTH_COOKIE_NAME,
  clearAuthCookie
} from "@/lib/server/auth/session-cookie";
import { getBearerToken } from "@/lib/server/security/token/token-logic";
import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
  const hadToken =
    getBearerToken(request) !== null ||
    request.cookies.get(AUTH_COOKIE_NAME)?.value !== undefined;

  let authResult;
  try {
    authResult = await authenticateRequest(request);
  } catch (error) {
    console.error("Authentication error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }

  if (!authResult.success || !authResult.dbUser) {
    const response = NextResponse.json(
      { success: true, user: null },
      { status: 200 }
    );
    if (hadToken) {
      clearAuthCookie(response);
    }
    return response;
  }

  return NextResponse.json({
    success: true,
    user: toAuthUserResponse(authResult.dbUser)
  });
}
