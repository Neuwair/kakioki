import { existsSync } from "node:fs";

const isCI = process.env.CI === "true";

if (existsSync(".env.test")) {
  process.loadEnvFile(".env.test");
} else if (!isCI) {
  throw new Error(
    ".env.test was not found in the project root. It must define DATABASE_URL and TEST_DB_ENDPOINT for the test database branch."
  );
}

const { DATABASE_URL, TEST_DB_ENDPOINT } = process.env;

if (!DATABASE_URL || !TEST_DB_ENDPOINT) {
  throw new Error("DATABASE_URL and TEST_DB_ENDPOINT must be set in .env.test");
}

if (!DATABASE_URL.includes(TEST_DB_ENDPOINT)) {
  throw new Error("DATABASE_URL in .env.test must point to the test branch");
}
