import { defineConfig, devices } from "@playwright/test";
import { KAKIOKI_CONFIG } from "./src/config/kakioki-config";
import { baseURL, isProdServer, port } from "./src/testing/helpers/test-server";
import "./test-env";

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
  webServer: isProdServer
    ? {
        command: `npm run build && npm run start -- -p ${port}`,
        url: baseURL,
        reuseExistingServer: false,
        timeout: TEST_TIMEOUTS.serverStartup.production
      }
    : {
        command: `npx next dev -p ${port}`,
        url: baseURL,
        reuseExistingServer: false,
        timeout: TEST_TIMEOUTS.serverStartup.development
      }
});
