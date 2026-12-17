import { NextResponse } from "next/server";
import { UserRepository } from "@/lib";
import {
  getJwtConfigErrorResponse,
  invalidRequestBodyResponse,
  parseJsonObjectBody
} from "@/lib/server/auth/helpers/auth-route-helpers";
import { toAuthUserResponse } from "@/lib/server/auth/helpers/auth-user-response";
import { setAuthCookie } from "@/lib/server/auth/session-cookie";
import { createAuthSession } from "@/lib/server/auth/session-issuance";
import { generateUserId } from "@/lib/server/database/db-initialize";
import { scheduleAccountDeletion } from "@/lib/server/security/logic/timer-delete-account";
import { hashPassword } from "@/lib/server/security/config/config-argon";
import { KAKIOKI_CONFIG } from "@/config/kakioki-config";
import {
  isAuthKey32,
  isPublicKey32,
  isSalt,
  isWellFormedV2Key
} from "@/lib/shared/encrypted-key-parts";
import {
  hasTooLongNormalizedEmail,
  normalizeEmail
} from "@/lib/shared/normalize-email";
import type { DbUser } from "@/types/types-user";

const DUPLICATE_EMAIL_ERROR = "You are not allowed to use this email address.";

function getFieldFromViolationText(value: unknown): "email" | "user_id" | null {
  if (typeof value !== "string") {
    return null;
  }
  const lowered = value.toLowerCase();
  if (lowered.includes("user_id")) {
    return "user_id";
  }
  if (lowered.includes("email")) {
    return "email";
  }
  return null;
}

function parseColumnFromDetail(detail: unknown): "email" | "user_id" | null {
  if (typeof detail !== "string") return null;
  const match = detail.match(/Key\s+\(([^)]+)\)/i);
  if (!match) return null;
  const column = match[1].toLowerCase();
  if (column === "user_id") return "user_id";
  if (column === "email") return "email";
  return null;
}

function getUniqueViolationField(error: unknown): "email" | "user_id" | null {
  const wrapped = error as { originalError?: unknown } | null;
  const source: unknown =
    wrapped && typeof wrapped === "object" && "originalError" in wrapped
      ? wrapped.originalError
      : error;
  if (!source || typeof source !== "object") {
    return null;
  }
  const fields = source as {
    code?: unknown;
    constraint?: unknown;
    detail?: unknown;
    message?: unknown;
  };
  if (fields.code !== "23505") {
    return null;
  }
  if (typeof fields.constraint === "string") {
    const fromConstraint = getFieldFromViolationText(fields.constraint);
    if (fromConstraint) return fromConstraint;
  }
  const fromDetail = parseColumnFromDetail(fields.detail);
  if (fromDetail) return fromDetail;
  if (typeof fields.message === "string") {
    return getFieldFromViolationText(fields.message);
  }
  return null;
}

export async function POST(request: Request) {
  try {
    const body = await parseJsonObjectBody(request);
    if (!body) {
      return invalidRequestBodyResponse();
    }
    const { username, salt, authKey, publicKey, secretKeyEncrypted } = body;
    const normalizedEmail = normalizeEmail(body.email);
    const trimmedUsername = typeof username === "string" ? username.trim() : "";

    if (
      !normalizedEmail ||
      !trimmedUsername ||
      salt === undefined ||
      salt === null ||
      authKey === undefined ||
      authKey === null
    ) {
      return NextResponse.json(
        { error: "Email, username, salt, and authKey are required" },
        { status: 400 }
      );
    }

    if (!isSalt(salt) || !isAuthKey32(authKey)) {
      return NextResponse.json(
        { error: "Invalid salt or authKey" },
        { status: 400 }
      );
    }

    if (!isPublicKey32(publicKey) || !isWellFormedV2Key(secretKeyEncrypted)) {
      return NextResponse.json(
        { error: "Invalid key material" },
        { status: 400 }
      );
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(normalizedEmail)) {
      return NextResponse.json(
        { error: "Invalid email format" },
        { status: 400 }
      );
    }

    if (hasTooLongNormalizedEmail(normalizedEmail)) {
      return NextResponse.json({ error: "Email is too long" }, { status: 400 });
    }

    if (trimmedUsername.length > KAKIOKI_CONFIG.account.maxUsernameLength) {
      return NextResponse.json(
        {
          error: `Username must be at most ${KAKIOKI_CONFIG.account.maxUsernameLength} characters`
        },
        { status: 400 }
      );
    }

    const configError = getJwtConfigErrorResponse("Registration");
    if (configError) {
      return configError;
    }

    const userRepository = new UserRepository();

    const existingUser = await userRepository.findByEmail(normalizedEmail);
    if (existingUser) {
      return NextResponse.json(
        { error: DUPLICATE_EMAIL_ERROR },
        { status: 400 }
      );
    }

    const passwordHash = await hashPassword(authKey);

    let newUser: DbUser | undefined;
    const maxAttempts = KAKIOKI_CONFIG.account.userIdCreateAttempts;
    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      try {
        newUser = await userRepository.create({
          user_id: generateUserId(),
          email: normalizedEmail,
          username: trimmedUsername,
          password_hash: passwordHash,
          auth_salt: salt,
          public_key: publicKey,
          secret_key_encrypted: secretKeyEncrypted
        });
        break;
      } catch (createError) {
        const violatedField = getUniqueViolationField(createError);
        if (violatedField === "email") {
          return NextResponse.json(
            { error: DUPLICATE_EMAIL_ERROR },
            { status: 400 }
          );
        }
        if (violatedField === "user_id") {
          if (attempt < maxAttempts) {
            continue;
          }
          return NextResponse.json(
            { error: "Failed to generate valid user ID" },
            { status: 500 }
          );
        }
        throw createError;
      }
    }

    if (!newUser) {
      return NextResponse.json(
        { error: "Failed to generate valid user ID" },
        { status: 500 }
      );
    }

    let token: string;
    try {
      await scheduleAccountDeletion(newUser);
      token = await createAuthSession({
        id: newUser.id,
        userId: newUser.user_id
      });
    } catch (sessionError) {
      console.error("Registration session creation error:", sessionError);
      try {
        await userRepository.deleteById(newUser.id);
      } catch (cleanupError) {
        console.error(
          "Failed to rollback user after registration error:",
          cleanupError
        );
      }
      return NextResponse.json(
        {
          error: "Registration temporarily unavailable. Please try again later."
        },
        { status: 500 }
      );
    }

    const response = NextResponse.json(
      {
        success: true,
        message: "User registered successfully",
        user: toAuthUserResponse(newUser)
      },
      { status: 201 }
    );
    setAuthCookie(response, token);
    return response;
  } catch (error) {
    console.error("Registration error:", error);
    return NextResponse.json(
      { error: "An error occurred during registration" },
      { status: 500 }
    );
  }
}
