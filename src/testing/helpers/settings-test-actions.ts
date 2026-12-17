import { KAKIOKI_CONFIG } from "@/config/kakioki-config";
import { KAKIOKI_TEST_CONFIG } from "@/config/kakioki-test-config";
import { expect, type Page } from "@playwright/test";

export async function changePassword(
  page: Page,
  currentPassword: string,
  newPassword: string
) {
  if (new URL(page.url()).pathname !== "/settings") {
    await page.goto("/settings");
  }
  const unlockPassword = page.getByLabel(
    KAKIOKI_TEST_CONFIG.SETTINGS_TEST_VALUES.unlockPasswordLabel,
    { exact: true }
  );
  await unlockPassword
    .waitFor({
      state: "visible",
      timeout: KAKIOKI_CONFIG.testing.timeouts.assertion.unlockGate
    })
    .catch(() => undefined);
  if (await unlockPassword.isVisible()) {
    await unlockPassword.fill(currentPassword);
    await page.getByRole("button", { name: "Unlock" }).click();
  }

  await page
    .locator(KAKIOKI_TEST_CONFIG.SETTINGS_TEST_VALUES.currentPasswordSelector)
    .fill(currentPassword);
  await page
    .locator(KAKIOKI_TEST_CONFIG.SETTINGS_TEST_VALUES.newPasswordSelector)
    .fill(newPassword);
  await page.getByRole("button", { name: "Save" }).click();
  await expect(
    page.getByText(KAKIOKI_TEST_CONFIG.SETTINGS_TEST_VALUES.passwordChangedText)
  ).toBeVisible({
    timeout: KAKIOKI_CONFIG.testing.timeouts.assertion.extended
  });
}
