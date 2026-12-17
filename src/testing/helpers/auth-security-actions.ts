import { KAKIOKI_TEST_CONFIG } from "@/config/kakioki-test-config";
import { type APIRequestContext } from "@playwright/test";

export async function postMe(api: APIRequestContext) {
  return api.post(KAKIOKI_TEST_CONFIG.AUTH_SECURITY_ROUTES.me, { data: {} });
}

export async function logout(api: APIRequestContext) {
  return api.post(KAKIOKI_TEST_CONFIG.AUTH_SECURITY_ROUTES.logout);
}
