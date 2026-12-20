import "./test-env";

import { defineConfig, devices } from "@playwright/test";
import { KAKIOKI_CONFIG } from "./src/config/kakioki-config";
import { baseURL, port } from "./src/testing/helpers/test-server";

process.env.NEXT_PUBLIC_E2E_FAST_CRYPTO = "1";

const TEST_TIMEOUTS = KAKIOKI_CONFIG.testing.timeouts;

export default defineConfig({
  testDir: "./src/testing/e2e",
  testMatch: "**/*.spec.ts",
  workers: 1,
  timeout: TEST_TIMEOUTS.test.default,
  expect: { timeout: TEST_TIMEOUTS.assertion.default },
  forbidOnly: !!process.env.CI,
  reporter: [["list"], ["html", { open: "never" }]],
  globalSetup: "./src/testing/helpers/global-setup",
  use: {
    baseURL,
    trace: "retain-on-failure",
    actionTimeout: TEST_TIMEOUTS.assertion.extended,
    navigationTimeout: TEST_TIMEOUTS.assertion.extended
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: `npm run build && npm run start -- -p ${port}`,
    url: baseURL,
    reuseExistingServer: false,
    timeout: TEST_TIMEOUTS.serverStartup.production,
    stdout: "pipe",
    stderr: "pipe",
    env: { NEXT_PUBLIC_E2E_FAST_CRYPTO: "1" }
  }
});
