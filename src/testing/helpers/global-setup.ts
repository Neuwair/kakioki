import { KAKIOKI_CONFIG } from "@/config/kakioki-config";
import { KAKIOKI_TEST_CONFIG } from "@/config/kakioki-test-config";
import { baseURL, isProdServer } from "@/testing/helpers/test-server";

const GLOBAL_SETUP_REQUEST_TIMEOUT =
  KAKIOKI_CONFIG.testing.timeouts.globalSetupRequest;

export default async function globalSetup() {
  if (isProdServer) {
    return;
  }

  for (const path of KAKIOKI_TEST_CONFIG.GLOBAL_SETUP_REQUEST_PATHS) {
    try {
      const response = await fetch(`${baseURL}${path}`, {
        signal: AbortSignal.timeout(GLOBAL_SETUP_REQUEST_TIMEOUT)
      });
      response.body?.cancel();
    } catch (error) {
      console.warn(`[globalSetup] Failed to warm ${path}:`, error);
    }
  }
}
