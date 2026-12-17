import { KAKIOKI_CONFIG } from "@/config/kakioki-config";

export function normalizeEmail(email: unknown): string {
  return typeof email === "string" ? email.trim().toLowerCase() : "";
}

export function hasTooLongNormalizedEmail(normalizedEmail: string): boolean {
  return normalizedEmail.length > KAKIOKI_CONFIG.account.normalizedEmailLength;
}
