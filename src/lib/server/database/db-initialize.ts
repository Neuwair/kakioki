import { KAKIOKI_CONFIG } from "@/config/kakioki-config";
import { neon } from "@neondatabase/serverless";
import { randomBytes } from "crypto";

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL environment variable is not set");
}

export const sql = neon(process.env.DATABASE_URL);

export class DatabaseError extends Error {
  constructor(
    message: string,
    public originalError?: Error
  ) {
    super(message);
    this.name = "DatabaseError";
  }
}

export function generateUserId(): string {
  const chars = KAKIOKI_CONFIG.account.userIdChars;
  const idLength = KAKIOKI_CONFIG.account.userIdLength;
  const bytes = randomBytes(idLength);
  let result = "";
  for (let i = 0; i < idLength; i++) {
    result += chars[bytes[i] % chars.length];
  }
  return result;
}
