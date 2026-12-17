import { KAKIOKI_CONFIG } from "@/config/kakioki-config";
import { DatabaseError, sql } from "@/lib/server/database/db-initialize";
import { normalizeEmail } from "@/lib/shared/normalize-email";
import type {
  CreateUserData,
  DbUser,
  UpdateUserData
} from "@/types/types-media";

export class UserRepository {
  async create(userData: CreateUserData): Promise<DbUser> {
    try {
      const defaultBio = userData.bio || KAKIOKI_CONFIG.account.defaultBio;
      const result = await sql`
        INSERT INTO users (user_id, email, username, password_hash, auth_salt, public_key, secret_key_encrypted, avatar_url, bio, verification_token, is_default)
        VALUES (
          ${userData.user_id},
          ${userData.email},
          ${userData.username},
          ${userData.password_hash},
          ${userData.auth_salt ?? null},
          ${userData.public_key ?? null},
          ${userData.secret_key_encrypted ?? null},
          ${userData.avatar_url ?? null},
          ${defaultBio},
          ${userData.verification_token ?? null},
          ${userData.is_default ?? false}
        )
        RETURNING *
      `;
      return result[0] as DbUser;
    } catch (error) {
      throw new DatabaseError("Failed to create DbUser", error as Error);
    }
  }

  async findById(id: number): Promise<DbUser | null> {
    try {
      const result = await sql`
        SELECT * FROM users WHERE id = ${id} LIMIT 1
      `;
      return (result[0] as DbUser) || null;
    } catch (error) {
      throw new DatabaseError("Failed to find DbUser by ID", error as Error);
    }
  }

  async findDefaultUsers(): Promise<DbUser[]> {
    try {
      const result = await sql`
        SELECT * FROM users
        WHERE is_default = TRUE
        ORDER BY id
      `;
      return result as DbUser[];
    } catch (error) {
      throw new DatabaseError("Failed to find default users", error as Error);
    }
  }

  async deleteDefaultUserById(id: number): Promise<boolean> {
    try {
      const result = await sql`
        DELETE FROM users
        WHERE id = ${id} AND is_default = TRUE
        RETURNING id
      `;
      return result.length > 0;
    } catch (error) {
      throw new DatabaseError("Failed to delete default user", error as Error);
    }
  }

  async findByUserId(userId: string): Promise<DbUser | null> {
    try {
      const result = await sql`
        SELECT * FROM users WHERE user_id = ${userId} LIMIT 1
      `;
      return (result[0] as DbUser) || null;
    } catch (error) {
      throw new DatabaseError(
        "Failed to find DbUser by DbUser ID",
        error as Error
      );
    }
  }

  async findByEmail(email: string): Promise<DbUser | null> {
    try {
      const normalizedEmail = normalizeEmail(email);
      const result = await sql`
        SELECT * FROM users WHERE LOWER(email) = ${normalizedEmail} LIMIT 1
      `;
      return (result[0] as DbUser) || null;
    } catch (error) {
      throw new DatabaseError("Failed to find DbUser by email", error as Error);
    }
  }

  async deleteById(id: number): Promise<boolean> {
    try {
      const result = await sql`
        DELETE FROM users
        WHERE id = ${id} AND is_default = FALSE
        RETURNING id
      `;
      return result.length > 0;
    } catch (error) {
      throw new DatabaseError("Failed to delete DbUser", error as Error);
    }
  }

  async updateCredentials(
    id: number,
    passwordHash: string,
    secretKeyEncrypted?: string | null,
    authSalt?: string | null
  ): Promise<DbUser | null> {
    try {
      if (secretKeyEncrypted === undefined && authSalt === undefined) {
        const result = await sql`
          UPDATE users
          SET password_hash = ${passwordHash}, updated_at = CURRENT_TIMESTAMP
          WHERE id = ${id}
          RETURNING *
        `;
        return (result[0] as DbUser) || null;
      }

      const result = await sql`
        UPDATE users
        SET password_hash = ${passwordHash},
            secret_key_encrypted = ${secretKeyEncrypted ?? null},
            auth_salt = ${authSalt ?? null},
            updated_at = CURRENT_TIMESTAMP
        WHERE id = ${id}
        RETURNING *
      `;
      return (result[0] as DbUser) || null;
    } catch (error) {
      throw new DatabaseError(
        "Failed to update DbUser credentials",
        error as Error
      );
    }
  }

  async updateCredentialsIfCurrentHash(
    id: number,
    currentPasswordHash: string,
    newPasswordHash: string,
    authSalt: string,
    secretKeyEncrypted: string
  ): Promise<boolean> {
    try {
      const result = await sql`
        UPDATE users
        SET password_hash = ${newPasswordHash},
            auth_salt = ${authSalt},
            secret_key_encrypted = ${secretKeyEncrypted},
            updated_at = CURRENT_TIMESTAMP
        WHERE id = ${id} AND password_hash = ${currentPasswordHash}
        RETURNING id
      `;
      return result.length > 0;
    } catch (error) {
      throw new DatabaseError(
        "Failed to update DbUser credentials",
        error as Error
      );
    }
  }

  async migrateLegacyCredentials(
    id: number,
    authKeyHash: string,
    authSalt: string,
    publicKey: string | null,
    secretKeyEncrypted: string
  ): Promise<boolean> {
    try {
      const result = await sql`
        UPDATE users
        SET password_hash = ${authKeyHash},
            auth_salt = ${authSalt},
            public_key = COALESCE(public_key, ${publicKey}),
            secret_key_encrypted = ${secretKeyEncrypted},
            updated_at = CURRENT_TIMESTAMP
        WHERE id = ${id} AND auth_salt IS NULL
        RETURNING id
      `;
      return result.length > 0;
    } catch (error) {
      throw new DatabaseError(
        "Failed to migrate DbUser credentials",
        error as Error
      );
    }
  }

  async update(id: number, updateData: UpdateUserData): Promise<DbUser | null> {
    try {
      const filteredData = Object.fromEntries(
        Object.entries(updateData).filter(([, value]) => value !== undefined)
      );

      if (Object.keys(filteredData).length === 0) {
        return this.findById(id);
      }

      if (
        "avatar_url" in filteredData &&
        typeof filteredData.avatar_url === "string"
      ) {
        console.log("Avatar URL length:", filteredData.avatar_url.length);
        if (filteredData.avatar_url.length > 100) {
          console.log(
            "Avatar URL preview:",
            filteredData.avatar_url.substring(0, 50) + "..."
          );
        }
      }

      if (
        "avatar_url" in filteredData &&
        Object.keys(filteredData).length === 1
      ) {
        const result = await sql`
          UPDATE users 
          SET avatar_url = ${filteredData.avatar_url}, updated_at = CURRENT_TIMESTAMP
          WHERE id = ${id}
          RETURNING *
        `;
        return (result[0] as DbUser) || null;
      }

      if ("email" in filteredData && Object.keys(filteredData).length === 1) {
        const result = await sql`
          UPDATE users
          SET email = ${filteredData.email}, updated_at = CURRENT_TIMESTAMP
          WHERE id = ${id}
          RETURNING *
        `;
        return (result[0] as DbUser) || null;
      }

      if (
        "username" in filteredData &&
        Object.keys(filteredData).length === 1
      ) {
        const result = await sql`
          UPDATE users 
          SET username = ${filteredData.username}, updated_at = CURRENT_TIMESTAMP
          WHERE id = ${id}
          RETURNING *
        `;
        return (result[0] as DbUser) || null;
      }

      if (
        "is_verified" in filteredData &&
        Object.keys(filteredData).length === 1
      ) {
        const result = await sql`
          UPDATE users 
          SET is_verified = ${filteredData.is_verified}, updated_at = CURRENT_TIMESTAMP
          WHERE id = ${id}
          RETURNING *
        `;
        return (result[0] as DbUser) || null;
      }

      if (
        "verification_token" in filteredData &&
        Object.keys(filteredData).length === 1
      ) {
        const result = await sql`
          UPDATE users 
          SET verification_token = ${filteredData.verification_token}, updated_at = CURRENT_TIMESTAMP
          WHERE id = ${id}
          RETURNING *
        `;
        return (result[0] as DbUser) || null;
      }

      if (
        "password_hash" in filteredData &&
        Object.keys(filteredData).length === 1
      ) {
        const result = await sql`
          UPDATE users 
          SET password_hash = ${filteredData.password_hash}, updated_at = CURRENT_TIMESTAMP
          WHERE id = ${id}
          RETURNING *
        `;
        return (result[0] as DbUser) || null;
      }

      if ("bio" in filteredData && Object.keys(filteredData).length === 1) {
        const result = await sql`
          UPDATE users 
          SET bio = ${filteredData.bio}, updated_at = CURRENT_TIMESTAMP
          WHERE id = ${id}
          RETURNING *
        `;
        return (result[0] as DbUser) || null;
      }

      if (
        "public_key" in filteredData &&
        Object.keys(filteredData).length === 1
      ) {
        const result = await sql`
          UPDATE users
          SET public_key = ${filteredData.public_key}, updated_at = CURRENT_TIMESTAMP
          WHERE id = ${id}
          RETURNING *
        `;
        return (result[0] as DbUser) || null;
      }

      if (
        "secret_key_encrypted" in filteredData &&
        Object.keys(filteredData).length === 1
      ) {
        const result = await sql`
          UPDATE users
          SET secret_key_encrypted = ${filteredData.secret_key_encrypted}, updated_at = CURRENT_TIMESTAMP
          WHERE id = ${id}
          RETURNING *
        `;
        return (result[0] as DbUser) || null;
      }

      const allowedFields = [
        "email",
        "username",
        "avatar_url",
        "bio",
        "is_verified",
        "verification_token",
        "password_hash",
        "auth_salt",
        "public_key",
        "secret_key_encrypted"
      ];

      const entries = Object.entries(filteredData).filter(([k]) =>
        allowedFields.includes(k)
      );

      if (entries.length === 0) {
        return this.findById(id);
      }

      const setFragments = entries.map(
        ([key, value]) => sql`${sql.unsafe(key)} = ${value}`
      );
      let setClause = setFragments[0];
      for (let i = 1; i < setFragments.length; i++) {
        setClause = sql`${setClause}, ${setFragments[i]}`;
      }

      const result = await sql`
        UPDATE users
        SET ${setClause}, updated_at = CURRENT_TIMESTAMP
        WHERE id = ${id}
        RETURNING *
      `;

      return (result[0] as DbUser) || null;
    } catch (error) {
      console.error("Error updating DbUser:", error);
      throw new DatabaseError("Failed to update DbUser", error as Error);
    }
  }

  async updateLastSeen(id: number): Promise<void> {
    try {
      await sql`
        UPDATE users
        SET last_seen_at = CURRENT_TIMESTAMP
        WHERE id = ${id}
      `;
    } catch (error) {
      throw new DatabaseError("Failed to update last_seen_at", error as Error);
    }
  }
}
