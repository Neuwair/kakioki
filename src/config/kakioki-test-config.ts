export const KAKIOKI_TEST_CONFIG = {
  AUTH_TEST_VALUES: {
    email: "test@example.test",
    username: "testuser",
    userId: "TESTUSER",
    password: "test-password",
    authKey: "A".repeat(43),
    salt: "A".repeat(22),
    publicKey: "A".repeat(43),
    nonce: "A".repeat(32),
    ciphertext: "A".repeat(64),
    secretKeyEncrypted: `v2:${"A".repeat(32)}.${"A".repeat(64)}`,
    sessionId: "11111111-1111-1111-1111-111111111111",
    token: "test-token",
    passwordHash: "test-password-hash"
  } as const,
  JWT_TEST_SECRETS: {
    test: "unit-tests-use-a-non-production-secret-value",
    short: "short",
    productionShort: "x".repeat(31),
    productionValid: "x".repeat(32),
    wrong: "a-different-unit-test-secret-value"
  } as const,
  SETTINGS_TEST_VALUES: {
    unlockPasswordLabel: "Password",
    currentPasswordSelector: "#currentPassword",
    newPasswordSelector: "#newPassword",
    passwordChangedText: "Password Changed Successfully!"
  } as const,
  GLOBAL_SETUP_REQUEST_PATHS: [
    "/",
    "/chat",
    "/settings",
    "/api/auth/register",
    "/api/auth/login",
    "/api/auth/me",
    "/api/auth/salt",
    "/api/auth/logout",
    "/api/auth/profile",
    "/api/auth/migrate",
    "/api/friend/request",
    "/api/chat/send",
    "/api/chat/0",
    "/api/security",
    "/api/auth/presence"
  ],
  TEST_EMAIL_DOMAIN: "example.test",
  AUTH_SECURITY_ROUTES: {
    register: "/api/auth/register",
    login: "/api/auth/login",
    logout: "/api/auth/logout",
    me: "/api/auth/me",
    migrate: "/api/auth/migrate",
    profile: "/api/auth/profile",
    salt: "/api/auth/salt"
  } as const
} as const;

export function bodyContainsSensitiveField(
  body: unknown,
  secrets: readonly string[]
): boolean {
  const serialized = JSON.stringify(body);
  return secrets.some((secret) => serialized.includes(secret));
}
