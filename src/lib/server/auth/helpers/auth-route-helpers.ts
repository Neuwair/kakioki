import { NextResponse, type NextRequest } from "next/server";
import { requireAuth } from "@/lib/server/auth/server-auth";
import { ensureJwtSecretForProduction } from "@/lib/server/security/token/token-logic";
import { checkOrigin } from "@/lib/server/security/origin-check";
import { hasTooLongNormalizedEmail } from "@/lib/shared/normalize-email";
import type { AuthenticatedUser } from "@/types/types-user";

async function parseJsonObjectBody(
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

function invalidRequestBodyResponse(): NextResponse {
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

type AuthBodyResult =
  | { kind: "body"; body: Record<string, unknown> }
  | { kind: "response"; response: NextResponse };

export async function parseAuthRequestBody(
  request: Request
): Promise<AuthBodyResult> {
  const originError = checkOrigin(request);
  if (originError) {
    return { kind: "response", response: originError };
  }
  const body = await parseJsonObjectBody(request);
  if (!body) {
    return { kind: "response", response: invalidRequestBodyResponse() };
  }
  return { kind: "body", body };
}

export function validateEmailLength(
  normalizedEmail: string
): NextResponse | null {
  if (hasTooLongNormalizedEmail(normalizedEmail)) {
    return NextResponse.json({ error: "Email is too long" }, { status: 400 });
  }
  return null;
}

export function handleAuthError(action: string, error: unknown): NextResponse {
  console.error(`${action} error:`, error);
  return NextResponse.json(
    { error: `An error occurred during ${action.toLowerCase()}` },
    { status: 500 }
  );
}
