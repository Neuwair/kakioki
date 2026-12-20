import { NextResponse } from "next/server";
import { createAuthSession } from "@/lib/server/auth/session-issuance";
import { setAuthCookie } from "@/lib/server/auth/session-cookie";
import { toAuthUserResponse } from "@/lib/server/auth/helpers/auth-user-response";
import type { DbUser } from "@/types/types-user";

type CreateAuthSessionResponseOptions = {
  beforeCreate?: () => Promise<void>;
  onFailure?: (error: unknown) => Promise<void>;
  failureLabel: string;
  failureMessage: string;
  extraBody?: Record<string, unknown>;
  status?: number;
};

export async function createAuthSessionResponse(
  user: DbUser,
  options: CreateAuthSessionResponseOptions
): Promise<NextResponse> {
  let token: string;
  try {
    await options.beforeCreate?.();
    token = await createAuthSession({ id: user.id, userId: user.user_id });
  } catch (sessionError) {
    console.error(`${options.failureLabel}:`, sessionError);
    await options.onFailure?.(sessionError);
    return NextResponse.json(
      { error: options.failureMessage },
      { status: 500 }
    );
  }

  const response = NextResponse.json(
    {
      success: true,
      ...options.extraBody,
      user: toAuthUserResponse(user)
    },
    { status: options.status }
  );
  setAuthCookie(response, token);
  return response;
}
