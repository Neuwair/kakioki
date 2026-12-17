import { KAKIOKI_TEST_CONFIG } from "@/config/kakioki-test-config";
import { randomUUID } from "node:crypto";

export function createTestEmail(localPart: string): string {
  return `${localPart}@${KAKIOKI_TEST_CONFIG.TEST_EMAIL_DOMAIN}`;
}

export function createTestPassword(prefix: string): string {
  return `${prefix}-${randomUUID()}-Password`;
}
