import { DatabaseError, sql } from "@/lib/server/database/db-initialize";

let schemaPromise: Promise<void> | null = null;

function ensureAuthSessionsTable(): Promise<void> {
  if (!schemaPromise) {
    schemaPromise = sql`
      CREATE TABLE IF NOT EXISTS auth_sessions (
        session_id UUID PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
        revoked_at TIMESTAMP WITH TIME ZONE,
        created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `
      .then(() => undefined)
      .catch((error: unknown) => {
        schemaPromise = null;
        throw new DatabaseError(
          "Failed to initialize auth sessions",
          error as Error
        );
      });
  }
  return schemaPromise;
}

export class AuthSessionRepository {
  async create(
    sessionId: string,
    userId: number,
    expiresAt: Date
  ): Promise<void> {
    await ensureAuthSessionsTable();
    try {
      await sql`
        INSERT INTO auth_sessions (session_id, user_id, expires_at)
        VALUES (${sessionId}, ${userId}, ${expiresAt.toISOString()})
      `;
    } catch (error) {
      throw new DatabaseError("Failed to create auth session", error as Error);
    }
  }

  async isActive(sessionId: string, userId: number): Promise<boolean> {
    await ensureAuthSessionsTable();
    try {
      const rows = await sql`
        SELECT 1
        FROM auth_sessions
        WHERE session_id = ${sessionId}
          AND user_id = ${userId}
          AND revoked_at IS NULL
          AND expires_at > CURRENT_TIMESTAMP
        LIMIT 1
      `;
      return rows.length > 0;
    } catch (error) {
      throw new DatabaseError(
        "Failed to validate auth session",
        error as Error
      );
    }
  }

  async revoke(sessionId: string, userId: number): Promise<void> {
    await ensureAuthSessionsTable();
    try {
      await sql`
        UPDATE auth_sessions
        SET revoked_at = CURRENT_TIMESTAMP
        WHERE session_id = ${sessionId}
          AND user_id = ${userId}
          AND revoked_at IS NULL
      `;
    } catch (error) {
      throw new DatabaseError("Failed to revoke auth session", error as Error);
    }
  }

  async revokeAllExcept(sessionId: string, userId: number): Promise<void> {
    await ensureAuthSessionsTable();
    try {
      await sql`
        UPDATE auth_sessions
        SET revoked_at = CURRENT_TIMESTAMP
        WHERE user_id = ${userId}
          AND session_id <> ${sessionId}
          AND revoked_at IS NULL
      `;
    } catch (error) {
      throw new DatabaseError(
        "Failed to revoke other auth sessions",
        error as Error
      );
    }
  }
}
