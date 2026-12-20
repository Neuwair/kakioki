import { NextResponse } from "next/server";
import { UserRepository } from "@/lib";
import {
  getJwtConfigErrorResponse,
  parseAuthRequestBody,
  validateEmailLength,
  handleAuthError
} from "@/lib/server/auth/helpers/auth-route-helpers";
import { createAuthSessionResponse } from "@/lib/server/auth/helpers/auth-session-response";
import { KAKIOKI_CONFIG } from "@/config/kakioki-config";
import {
  getDummyPasswordHash,
  verifyPassword
} from "@/lib/server/security/config/config-argon";
import { isAuthKey32 } from "@/lib/shared/encrypted-key-parts";
import { normalizeEmail } from "@/lib/shared/normalize-email";
import type { DbUser } from "@/types/types-user";

type LoginCredential = { authKey: string } | { password: string };

function invalidCredentialsResponse() {
  return NextResponse.json(
    { error: "Invalid email or credentials" },
    { status: 401 }
  );
}

async function verifyCredential(
  user: DbUser | null,
  credential: LoginCredential
): Promise<boolean> {
  const credentialValue =
    "authKey" in credential ? credential.authKey : credential.password;
  const useDummyHash =
    !user ||
    ("authKey" in credential &&
      (!user.auth_salt || !isAuthKey32(credential.authKey))) ||
    ("password" in credential &&
      (Boolean(user.auth_salt) ||
        credential.password.length >
          KAKIOKI_CONFIG.account.maxLegacyPasswordLength));
  if (useDummyHash) {
    await verifyPassword(credentialValue, await getDummyPasswordHash());
    return false;
  }
  return verifyPassword(credentialValue, user.password_hash ?? "");
}

export async function POST(request: Request) {
  try {
    const bodyResult = await parseAuthRequestBody(request);
    if (bodyResult.kind === "response") {
      return bodyResult.response;
    }
    const { body } = bodyResult;
    const { authKey, password } = body;
    const normalizedEmail = normalizeEmail(body.email);
    const hasAuthKey = authKey !== undefined;
    const hasPassword = password !== undefined;

    if (hasAuthKey && hasPassword) {
      return NextResponse.json(
        { error: "Provide only one of authKey or password" },
        { status: 400 }
      );
    }

    if (
      !normalizedEmail ||
      (!hasAuthKey && !hasPassword) ||
      (hasAuthKey && (typeof authKey !== "string" || authKey.length === 0)) ||
      (hasPassword && (typeof password !== "string" || password.length === 0))
    ) {
      return NextResponse.json(
        { error: "Email and credentials are required" },
        { status: 400 }
      );
    }

    const emailTooLong = validateEmailLength(normalizedEmail);
    if (emailTooLong) {
      return emailTooLong;
    }

    const configError = getJwtConfigErrorResponse("Login");
    if (configError) {
      return configError;
    }

    const credential: LoginCredential = hasAuthKey
      ? { authKey: authKey as string }
      : { password: password as string };

    const user = await new UserRepository().findByEmail(normalizedEmail);
    const isValid = await verifyCredential(user, credential);
    if (!user || !isValid) {
      return invalidCredentialsResponse();
    }

    return createAuthSessionResponse(user, {
      failureLabel: "Login token generation error",
      failureMessage:
        "Authentication temporarily unavailable. Please try again later."
    });
  } catch (error) {
    return handleAuthError("Login", error);
  }
}
