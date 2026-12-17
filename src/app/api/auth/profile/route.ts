import { KAKIOKI_CONFIG } from "@/config/kakioki-config";
import { FriendRepository, UserRepository } from "@/lib";
import { requireAuthenticatedJsonBody } from "@/lib/server/auth/helpers/auth-route-helpers";
import { publishFriendProfileUpdated } from "@/lib/server/realtime/ably-server";
import { AuthSessionRepository } from "@/lib/server/repositories/repo-auth-session";
import {
  hashPassword,
  verifyPassword
} from "@/lib/server/security/config/config-argon";
import {
  isAuthKey32,
  isSalt,
  isWellFormedV2Key
} from "@/lib/shared/encrypted-key-parts";
import {
  hasTooLongNormalizedEmail,
  normalizeEmail
} from "@/lib/shared/normalize-email";
import { NextRequest, NextResponse } from "next/server";

export async function PUT(request: NextRequest) {
  const authResult = await requireAuthenticatedJsonBody(request);
  if (authResult instanceof Response) {
    return authResult;
  }

  try {
    const {
      username,
      biography,
      currentAuthKey,
      newAuthKey,
      newSalt,
      newSecretKeyEncrypted,
      email
    } = authResult.body;

    const userIdNumber = authResult.user.id;
    const userRepository = new UserRepository();
    const friendRepository = new FriendRepository();
    const user = await userRepository.findById(userIdNumber);
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const profileUpdateData: {
      username?: string;
      bio?: string;
      email?: string;
    } = {};
    let credentialsChanged = false;

    if (typeof email === "string") {
      const normalizedEmail = normalizeEmail(email);
      const isValidEmail = /^[^\s@]+@[^\s@]+$/.test(normalizedEmail);

      if (normalizedEmail === user.email.toLowerCase()) {
        return NextResponse.json(
          { error: "This @email address is the same as the current one." },
          { status: 400 }
        );
      }

      if (!isValidEmail || hasTooLongNormalizedEmail(normalizedEmail)) {
        return NextResponse.json(
          { error: "This @email address is invalid." },
          { status: 400 }
        );
      }

      const existingUser = await userRepository.findByEmail(normalizedEmail);
      if (existingUser && existingUser.id !== userIdNumber) {
        return NextResponse.json(
          { error: "This @email address is invalid." },
          { status: 400 }
        );
      }

      profileUpdateData.email = normalizedEmail;
    }

    if (typeof username === "string" && username) {
      if (username.length > KAKIOKI_CONFIG.account.maxUsernameLength) {
        return NextResponse.json(
          {
            error: `Username must be at most ${KAKIOKI_CONFIG.account.maxUsernameLength} characters`
          },
          { status: 400 }
        );
      }
      profileUpdateData.username = username;
    }

    if (typeof biography === "string") {
      if (biography.length > KAKIOKI_CONFIG.account.maxBioLength) {
        return NextResponse.json(
          {
            error: `Biography must be at most ${KAKIOKI_CONFIG.account.maxBioLength} characters`
          },
          { status: 400 }
        );
      }
      profileUpdateData.bio =
        biography.trim() || KAKIOKI_CONFIG.account.defaultBio;
    }

    const hasPasswordChangeFields = [
      currentAuthKey,
      newAuthKey,
      newSalt,
      newSecretKeyEncrypted
    ].some((value) => value !== undefined);

    let validatedCurrentAuthKey: string | undefined;
    let validatedNewAuthKey: string | undefined;
    let validatedNewSalt: string | undefined;
    let validatedNewSecretKeyEncrypted: string | undefined;

    if (hasPasswordChangeFields) {
      if (
        !isAuthKey32(currentAuthKey) ||
        !isAuthKey32(newAuthKey) ||
        !isSalt(newSalt) ||
        !isWellFormedV2Key(newSecretKeyEncrypted)
      ) {
        return NextResponse.json(
          { error: "Invalid password change payload" },
          { status: 400 }
        );
      }
      validatedCurrentAuthKey = currentAuthKey;
      validatedNewAuthKey = newAuthKey;
      validatedNewSalt = newSalt;
      validatedNewSecretKeyEncrypted = newSecretKeyEncrypted;
    }

    if (
      validatedCurrentAuthKey &&
      validatedNewAuthKey &&
      validatedNewSalt &&
      validatedNewSecretKeyEncrypted
    ) {
      if (!user.password_hash) {
        return NextResponse.json({ error: "No password set" }, { status: 400 });
      }
      const isValid = await verifyPassword(
        validatedCurrentAuthKey,
        user.password_hash
      );
      if (!isValid) {
        return NextResponse.json(
          { error: "Current password is incorrect" },
          { status: 400 }
        );
      }
      const nextPasswordHash = await hashPassword(validatedNewAuthKey);
      const updated = await userRepository.updateCredentialsIfCurrentHash(
        userIdNumber,
        user.password_hash,
        nextPasswordHash,
        validatedNewSalt,
        validatedNewSecretKeyEncrypted
      );
      if (!updated) {
        return NextResponse.json(
          { error: "Credentials changed. Please sign in again." },
          { status: 409 }
        );
      }
      credentialsChanged = true;

      await new AuthSessionRepository().revokeAllExcept(
        authResult.user.sessionId,
        userIdNumber
      );
    }

    if (Object.keys(profileUpdateData).length === 0 && !credentialsChanged) {
      return NextResponse.json({ error: "No data to update" }, { status: 400 });
    }

    let updatedUser = user;

    if (Object.keys(profileUpdateData).length > 0) {
      const profileUpdatedUser = await userRepository.update(
        userIdNumber,
        profileUpdateData
      );
      if (!profileUpdatedUser) {
        return NextResponse.json({ error: "User not found" }, { status: 404 });
      }
      updatedUser = profileUpdatedUser;
    }

    if (credentialsChanged) {
      const refreshed = await userRepository.findById(userIdNumber);
      if (!refreshed) {
        return NextResponse.json({ error: "User not found" }, { status: 404 });
      }
      updatedUser = refreshed;
    }

    if (Object.prototype.hasOwnProperty.call(profileUpdateData, "bio")) {
      try {
        const friendSummary =
          await friendRepository.getFriendSummary(userIdNumber);
        const recipientUserIds = friendSummary.friends.map(
          (entry) => entry.user.id
        );

        await publishFriendProfileUpdated(recipientUserIds, {
          id: updatedUser.id,
          user_id: updatedUser.user_id,
          username: updatedUser.username,
          avatar_url: updatedUser.avatar_url,
          bio: updatedUser.bio || KAKIOKI_CONFIG.account.defaultBio,
          public_key: updatedUser.public_key
        });
      } catch (publishError) {
        console.error("Failed to publish friend profile update:", publishError);
      }
    }

    return NextResponse.json({
      success: true,
      user: {
        id: updatedUser.id,
        userId: updatedUser.user_id,
        email: updatedUser.email,
        username: updatedUser.username,
        avatarUrl: updatedUser.avatar_url,
        bio: updatedUser.bio
      }
    });
  } catch (error) {
    console.error("Error updating profile:", error);
    return NextResponse.json(
      { error: "Error updating profile" },
      { status: 500 }
    );
  }
}
