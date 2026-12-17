import { NextResponse, type NextRequest } from "next/server";
import { requireAuth } from "@/lib/server/auth/server-auth";
import { ensureJwtSecretForProduction } from "@/lib/server/security/token/token-logic";
import type { AuthenticatedUser } from "@/types/types-user";

export async function parseJsonObjectBody(
  request: Request
): Promise<Record<string, unknown> | null> {
  try {
    const body: unknown = await request.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return null;
    }
    return body as Record<string, unknown>;
  } catch {
    return null;
  }
}

export function invalidRequestBodyResponse(): NextResponse {
  return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
}

export async function requireAuthenticatedJsonBody(
  request: NextRequest
): Promise<
  { user: AuthenticatedUser; body: Record<string, unknown> } | Response
> {
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) {
    return authResult;
  }
  const body = await parseJsonObjectBody(request);
  if (!body) {
    return invalidRequestBodyResponse();
  }
  return { user: authResult.user, body };
}

export function getJwtConfigErrorResponse(action: string): NextResponse | null {
  try {
    ensureJwtSecretForProduction();
    return null;
  } catch (configError) {
    console.error(`${action} configuration error:`, configError);
    return NextResponse.json(
      { error: "Server configuration error. Please try again later." },
      { status: 500 }
    );
  }
}
