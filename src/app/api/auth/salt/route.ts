import { createHmac } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { UserRepository } from "@/lib";
import { normalizeEmail } from "@/lib/shared/normalize-email";
import {
  ensureFakeSaltSecretForProduction,
  getFakeSaltSecret
} from "@/lib/server/security/token/token-logic";

const FAKE_SALT_BYTES = 16;

function computeFakeSalt(normalizedEmail: string): string {
  const secret = getFakeSaltSecret();
  const digest = createHmac("sha256", secret)
    .update(normalizedEmail)
    .digest()
    .subarray(0, FAKE_SALT_BYTES);
  return digest.toString("base64url");
}

export async function GET(request: NextRequest) {
  try {
    ensureFakeSaltSecretForProduction();
  } catch (configError) {
    console.error("Salt endpoint configuration error:", configError);
    return NextResponse.json(
      { error: "Server configuration error. Please try again later." },
      { status: 500 }
    );
  }

  try {
    const normalizedEmail = normalizeEmail(
      request.nextUrl.searchParams.get("email")
    );

    const user = await new UserRepository().findByEmail(normalizedEmail);

    if (user?.auth_salt) {
      return NextResponse.json(
        { salt: user.auth_salt, keyVersion: 2 },
        { status: 200 }
      );
    }

    if (user) {
      return NextResponse.json(
        { salt: computeFakeSalt(normalizedEmail), keyVersion: 1 },
        { status: 200 }
      );
    }

    return NextResponse.json(
      { salt: computeFakeSalt(normalizedEmail), keyVersion: 2 },
      { status: 200 }
    );
  } catch (error) {
    console.error("Salt lookup error:", error);
    return NextResponse.json(
      { salt: computeFakeSalt(""), keyVersion: 2 },
      { status: 200 }
    );
  }
}
