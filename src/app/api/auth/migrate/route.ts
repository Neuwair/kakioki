import { NextRequest, NextResponse } from "next/server";
import { UserRepository } from "@/lib";
import { requireAuthenticatedJsonBody } from "@/lib/server/auth/helpers/auth-route-helpers";
import { AuthSessionRepository } from "@/lib/server/repositories/repo-auth-session";
import { hashPassword } from "@/lib/server/security/config/config-argon";
import {
  isAuthKey32,
  isPublicKey32,
  isSalt,
  isWellFormedV2Key
} from "@/lib/shared/encrypted-key-parts";

export async function POST(request: NextRequest) {
  const authResult = await requireAuthenticatedJsonBody(request);
  if (authResult instanceof Response) {
    return authResult;
  }

  try {
    const { authKey, salt, publicKey, secretKeyEncrypted } = authResult.body;

    if (
      !isAuthKey32(authKey) ||
      !isSalt(salt) ||
      !isPublicKey32(publicKey) ||
      !isWellFormedV2Key(secretKeyEncrypted)
    ) {
      return NextResponse.json(
        { error: "Invalid migration payload" },
        { status: 400 }
      );
    }

    const userId = authResult.user.id;
    const userRepository = new UserRepository();
    const user = await userRepository.findById(userId);
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    if (user.public_key && user.public_key !== publicKey) {
      return NextResponse.json(
        { error: "Public key is immutable" },
        { status: 400 }
      );
    }

    const authKeyHash = await hashPassword(authKey);
    const migrated = await userRepository.migrateLegacyCredentials(
      userId,
      authKeyHash,
      salt,
      user.public_key ? null : publicKey,
      secretKeyEncrypted
    );

    if (!migrated) {
      return NextResponse.json({
        success: true,
        migrated: false
      });
    }

    await new AuthSessionRepository().revokeAllExcept(
      authResult.user.sessionId,
      userId
    );

    return NextResponse.json({ success: true, migrated: true });
  } catch (error) {
    console.error("Migration error:", error);
    return NextResponse.json(
      { error: "An error occurred during migration" },
      { status: 500 }
    );
  }
}
