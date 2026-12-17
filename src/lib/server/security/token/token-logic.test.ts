import jwt from "jsonwebtoken";
import { afterEach, describe, expect, it, vi } from "vitest";
import { KAKIOKI_CONFIG } from "@/config/kakioki-config";
import { KAKIOKI_TEST_CONFIG } from "@/config/kakioki-test-config";

const SECRETS = KAKIOKI_TEST_CONFIG.JWT_TEST_SECRETS;

async function loadTokenLogic(env: Record<string, string>) {
  vi.resetModules();
  Object.entries(env).forEach(([key, value]) => vi.stubEnv(key, value));
  return import("./token-logic");
}

describe("JWT token logic", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("generates and validates a token for the expected identity", async () => {
    const { generateToken, verifyToken } = await loadTokenLogic({
      JWT_SECRET: SECRETS.test,
      STACK_SECRET_SERVER_KEY: "",
      JWT_PRIVATE_KEY: "",
      JWT_PUBLIC_KEY: "",
      NODE_ENV: "test"
    });
    const user = {
      id: 42,
      userId: "AB12CD34"
    };

    expect(verifyToken(generateToken(user))).toMatchObject({
      id: user.id,
      userId: user.userId
    });
  });

  it("rejects invalid signatures and expired tokens", async () => {
    const { generateToken, verifyToken } = await loadTokenLogic({
      JWT_SECRET: SECRETS.test,
      STACK_SECRET_SERVER_KEY: "",
      JWT_PRIVATE_KEY: "",
      JWT_PUBLIC_KEY: "",
      NODE_ENV: "test"
    });
    const user = {
      id: 42,
      userId: "AB12CD34"
    };
    const invalidSignature = jwt.sign(
      {
        id: user.id,
        userId: user.userId,
        exp: Math.floor(Date.now() / 1000) + 60
      },
      SECRETS.wrong
    );
    const expiredToken = jwt.sign(
      {
        id: user.id,
        userId: user.userId,
        exp: Math.floor(Date.now() / 1000) - 60
      },
      SECRETS.test
    );

    expect(verifyToken(invalidSignature)).toBeNull();
    expect(verifyToken(expiredToken)).toBeNull();
    expect(verifyToken(generateToken(user).slice(0, -1))).toBeNull();
  });

  it("throws in production when JWT_SECRET is shorter than minimum length", async () => {
    const { generateToken } = await loadTokenLogic({
      JWT_SECRET: SECRETS.productionShort,
      STACK_SECRET_SERVER_KEY: "",
      JWT_PRIVATE_KEY: "",
      JWT_PUBLIC_KEY: "",
      NODE_ENV: "production"
    });
    const user = { id: 1, userId: "TESTUSER" };
    expect(() => generateToken(user)).toThrow(
      `JWT secret must be at least ${KAKIOKI_CONFIG.auth.jwtSecretMinLength} characters in production`
    );
  });

  it("works in production with valid length secret", async () => {
    const { generateToken, verifyToken } = await loadTokenLogic({
      JWT_SECRET: SECRETS.productionValid,
      STACK_SECRET_SERVER_KEY: "",
      JWT_PRIVATE_KEY: "",
      JWT_PUBLIC_KEY: "",
      NODE_ENV: "production"
    });
    const user = { id: 1, userId: "TESTUSER" };
    const token = generateToken(user);
    expect(verifyToken(token)).toMatchObject({
      id: user.id,
      userId: user.userId
    });
  });

  it("signs and verifies with short secret outside production", async () => {
    const { generateToken, verifyToken } = await loadTokenLogic({
      JWT_SECRET: SECRETS.short,
      STACK_SECRET_SERVER_KEY: "",
      JWT_PRIVATE_KEY: "",
      JWT_PUBLIC_KEY: "",
      NODE_ENV: "development"
    });
    const user = { id: 1, userId: "TESTUSER" };
    const token = generateToken(user);
    expect(verifyToken(token)).toMatchObject({
      id: user.id,
      userId: user.userId
    });
  });

  it("throws from ensureJwtSecretForProduction in production with short secret", async () => {
    const { ensureJwtSecretForProduction } = await loadTokenLogic({
      JWT_SECRET: SECRETS.productionShort,
      STACK_SECRET_SERVER_KEY: "",
      JWT_PRIVATE_KEY: "",
      JWT_PUBLIC_KEY: "",
      NODE_ENV: "production"
    });
    expect(() => ensureJwtSecretForProduction()).toThrow(
      `JWT secret must be at least ${KAKIOKI_CONFIG.auth.jwtSecretMinLength} characters in production`
    );
  });
});
