import { KAKIOKI_CONFIG } from "@/config/kakioki-config";
import type { DbUser, User } from "@/types/types-user";

export function toAuthUserResponse(
  user: DbUser,
  keyOverrides?: Pick<User, "publicKey" | "secretKeyEncrypted">
): User {
  return {
    id: user.id,
    userId: user.user_id,
    email: user.email,
    username: user.username,
    avatarUrl: user.avatar_url,
    bio: user.bio || KAKIOKI_CONFIG.account.defaultBio,
    publicKey: keyOverrides?.publicKey ?? user.public_key,
    secretKeyEncrypted:
      keyOverrides?.secretKeyEncrypted ?? user.secret_key_encrypted,
    authSalt: user.auth_salt ?? undefined,
    keyVersion: user.auth_salt ? 2 : 1
  };
}
