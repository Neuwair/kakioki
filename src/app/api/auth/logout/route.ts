import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/server/auth/server-auth";
import { clearAuthCookie } from "@/lib/server/auth/session-cookie";
import { AuthSessionRepository } from "@/lib/server/repositories/repo-auth-session";

export async function POST(request: NextRequest) {
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) {
    if (authResult.status === 500) {
      return authResult;
    }
    const response = NextResponse.json(
      { error: "Unauthorized" },
      { status: 401 }
    );
    clearAuthCookie(response);
    return response;
  }

  try {
    await new AuthSessionRepository().revoke(
      authResult.user.sessionId,
      authResult.user.id
    );

    const response = NextResponse.json({ success: true });
    clearAuthCookie(response);
    return response;
  } catch (error) {
    console.error("Logout failed:", error);
    const response = NextResponse.json(
      { error: "Unable to end session" },
      { status: 500 }
    );
    clearAuthCookie(response);
    return response;
  }
}
