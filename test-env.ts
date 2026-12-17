import { existsSync } from "node:fs";

const isCI = process.env.CI === "true";

if (existsSync(".env.test")) {
  process.loadEnvFile(".env.test");
} else if (!isCI) {
  throw new Error("Missing.");
}

const { DATABASE_URL, TEST_DB_ENDPOINT } = process.env;

if (!DATABASE_URL || !TEST_DB_ENDPOINT) {
  throw new Error("DATABASE_URL and TEST_DB_ENDPOINT must be set in .env.test");
}

if (!DATABASE_URL.includes(TEST_DB_ENDPOINT)) {
  throw new Error("DATABASE_URL in .env.test must point to the test branch");
}
