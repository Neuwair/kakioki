import { readFile } from "fs/promises";
import { KAKIOKI_CONFIG } from "@/config/kakioki-config";
import { createTestAccount, signIn } from "@/testing/helpers/e2e-auth";
import { baseURL } from "@/testing/helpers/test-server";
import { expect, test } from "@playwright/test";
import { setupCspTestEnvironment } from "@/config/kakioki-test-config";

async function setupFriends(
  apiA: import("@playwright/test").APIRequestContext,
  apiB: import("@playwright/test").APIRequestContext,
  accountA: import("@/testing/helpers/e2e-auth").TestAccount,
  accountB: import("@/testing/helpers/e2e-auth").TestAccount
): Promise<void> {
  const requestResponse = await apiA.post("/api/friend/request", {
    data: { toUserId: accountB.id }
  });
  expect(requestResponse.ok()).toBe(true);
  const acceptResponse = await apiB.patch("/api/friend/request", {
    data: { fromUserId: accountA.id }
  });
  expect(acceptResponse.ok()).toBe(true);
}

test.describe("CSP violations", () => {
  test("canary: CSP violation collection works", async ({
    browser,
    playwright
  }, testInfo) => {
    test.setTimeout(KAKIOKI_CONFIG.testing.timeouts.test.default);
    const { api, page, cspViolations, dispose } = await setupCspTestEnvironment(
      browser,
      playwright,
      baseURL,
      testInfo
    );

    try {
      const { account } = await createTestAccount(api, "canary");
      await signIn(page, account);
      await expect(page).toHaveURL(/\/chat$/);

      await page.evaluate(() =>
        fetch("https://csp-canary.invalid/").catch(() => undefined)
      );

      await expect
        .poll(() => cspViolations.some((v) => v.includes("connect-src")))
        .toBeTruthy();
    } finally {
      await dispose();
    }
  });

  test("no CSP violations on main user flows", async ({
    browser,
    playwright
  }, testInfo) => {
    test.setTimeout(KAKIOKI_CONFIG.testing.timeouts.test.long);
    const { api, page, cspViolations, dispose } = await setupCspTestEnvironment(
      browser,
      playwright,
      baseURL,
      testInfo
    );

    const apiA = await playwright.request.newContext({ baseURL });
    const apiB = await playwright.request.newContext({ baseURL });

    try {
      const { account: alice } = await createTestAccount(apiA, "alice");
      const { account: bob } = await createTestAccount(apiB, "bob");
      await setupFriends(apiA, apiB, alice, bob);

      await signIn(page, alice);
      await expect(page).toHaveURL(/\/chat$/);

      const totalScripts = await page.locator("script").count();
      const nonceScripts = await page.locator("script[nonce]").count();
      expect(totalScripts).toBe(nonceScripts);

      await page.getByRole("button", { name: bob.username }).click();

      await expect(
        page.getByRole("textbox", { name: "Message" })
      ).toBeEnabled();

      await page
        .getByRole("textbox", { name: "Message" })
        .fill("Hello CSP test");
      await page.getByRole("button", { name: "Send message" }).click();

      await expect(page.getByText("Hello CSP test")).toBeVisible({
        timeout: 5000
      });

      await page.getByRole("button", { name: "Emoji" }).click();
      await expect(
        page.getByRole("dialog", { name: "Emoji picker" })
      ).toBeVisible();
      await page.keyboard.press("Escape");

      await page.goto("/settings");
      await expect(page).toHaveURL(/\/settings$/);
      await page.getByRole("button", { name: "Back" }).click();
      await expect(page).toHaveURL(/\/chat$/);

      await page.goto("/nonexistent-page-for-404");
      await expect(page).toHaveURL(/\/nonexistent-page-for-404$/);

      expect(cspViolations).toEqual([]);
    } finally {
      await apiA.dispose();
      await apiB.dispose();
      await dispose();
    }
  });

  test("asset route returns hardened headers", async ({
    browser,
    playwright
  }, testInfo) => {
    test.setTimeout(KAKIOKI_CONFIG.testing.timeouts.test.default);
    const { api, page, cspViolations, dispose } = await setupCspTestEnvironment(
      browser,
      playwright,
      baseURL,
      testInfo
    );

    try {
      const { account } = await createTestAccount(api, "asset");
      await signIn(page, account);
      await expect(page).toHaveURL(/\/chat$/);

      const uploadResponse = await page.request.post("/api/media", {
        multipart: {
          file: {
            name: "test.png",
            mimeType: "image/png",
            buffer: Buffer.from(
              "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
              "base64"
            )
          },
          mediaType: "image"
        }
      });
      expect(uploadResponse.ok()).toBe(true);
      const uploadData = await uploadResponse.json();
      const assetUrl = uploadData.file.url;

      const assetResponse = await page.request.get(assetUrl);
      expect(assetResponse.ok()).toBe(true);

      const headers = assetResponse.headers();
      expect(headers["x-content-type-options"]).toBe("nosniff");
      expect(headers["content-security-policy"]).toBe("sandbox");
      expect(headers["content-disposition"]).toContain("inline");
      expect(headers["content-disposition"]).toContain('filename="');
      expect(headers["cache-control"]).toContain("private, no-store");

      expect(cspViolations).toEqual([]);
    } finally {
      await dispose();
    }
  });

  test("YouTube thumbnail renders in composer and sent message and opens in a new tab", async ({
    browser,
    playwright
  }, testInfo) => {
    test.setTimeout(KAKIOKI_CONFIG.testing.timeouts.test.long);
    const { api, page, cspViolations, dispose } = await setupCspTestEnvironment(
      browser,
      playwright,
      baseURL,
      testInfo
    );

    const apiA = await playwright.request.newContext({ baseURL });
    const apiB = await playwright.request.newContext({ baseURL });

    const nextImageResponses: { url(): string; status(): number }[] = [];
    page.on("response", (response) => {
      if (response.url().includes("/_next/image")) {
        nextImageResponses.push(response);
      }
    });

    try {
      const { account: alice } = await createTestAccount(apiA, "yt");
      const { account: bob } = await createTestAccount(apiB, "ytb");
      await setupFriends(apiA, apiB, alice, bob);

      await signIn(page, alice);
      await expect(page).toHaveURL(/\/chat$/);

      await page.getByRole("button", { name: bob.username }).click();

      await expect(
        page.getByRole("textbox", { name: "Message" })
      ).toBeEnabled();

      const linkPreviewResponse = page.waitForResponse((res) =>
        res.url().includes("/api/link-preview")
      );

      await page
        .getByRole("textbox", { name: "Message" })
        .fill("https://www.youtube.com/watch?v=dQw4w9WgXcQ");

      await linkPreviewResponse;

      const composerCard = page.getByRole("button", {
        name: /Open preview for/
      });
      await expect(composerCard).toBeVisible({
        timeout: 10000
      });

      const composerImage = composerCard.locator("img").first();
      await expect(composerImage).toBeVisible();
      await expect
        .poll(
          async () =>
            await composerImage.evaluate(
              (img) => (img as HTMLImageElement).naturalWidth
            )
        )
        .toBeGreaterThan(0);

      await page.getByRole("button", { name: "Send message" }).click();

      const sentCard = page
        .getByRole("link", {
          name: /Open link preview for/
        })
        .first();
      await expect(sentCard).toBeVisible();
      await expect(sentCard).toHaveAttribute("target", "_blank");
      await expect(sentCard).toHaveAttribute("rel", /noopener/);
      await expect(sentCard).toHaveAttribute("rel", /noreferrer/);

      const sentImage = sentCard.locator("img").first();
      await expect(sentImage).toBeVisible();
      await expect
        .poll(
          async () =>
            await sentImage.evaluate(
              (img) => (img as HTMLImageElement).naturalWidth
            )
        )
        .toBeGreaterThan(0);

      const popupPromise = page.waitForEvent("popup");
      await sentCard.click();
      const popup = await popupPromise;
      await expect(popup).toHaveURL(/youtube\.com/);

      const badImageResponses = nextImageResponses.filter(
        (response) => response.status() >= 400 && response.status() < 500
      );
      expect(badImageResponses).toEqual([]);

      expect(cspViolations).toEqual([]);
    } finally {
      await apiA.dispose();
      await apiB.dispose();
      await dispose();
    }
  });

  test("Spotify link preview opens in a new tab without CSP violation", async ({
    browser,
    playwright
  }, testInfo) => {
    test.setTimeout(KAKIOKI_CONFIG.testing.timeouts.test.long);
    const { api, page, cspViolations, dispose } = await setupCspTestEnvironment(
      browser,
      playwright,
      baseURL,
      testInfo
    );

    const apiA = await playwright.request.newContext({ baseURL });
    const apiB = await playwright.request.newContext({ baseURL });

    try {
      const { account: alice } = await createTestAccount(apiA, "spa");
      const { account: bob } = await createTestAccount(apiB, "spb");
      await setupFriends(apiA, apiB, alice, bob);

      await signIn(page, alice);
      await expect(page).toHaveURL(/\/chat$/);

      await page.getByRole("button", { name: bob.username }).click();

      await expect(
        page.getByRole("textbox", { name: "Message" })
      ).toBeEnabled();

      const linkPreviewResponse = page.waitForResponse((res) =>
        res.url().includes("/api/link-preview")
      );

      await page
        .getByRole("textbox", { name: "Message" })
        .fill("https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT");

      await linkPreviewResponse;

      await page.getByRole("button", { name: "Send message" }).click();

      const card = page.getByRole("link", { name: /Open link preview for/ });
      await expect(card).toBeVisible();

      await expect(page.locator("iframe[src*='spotify.com']")).toHaveCount(0);

      await expect(card).toHaveAttribute("target", "_blank");
      await expect(card).toHaveAttribute("rel", /noopener/);
      await expect(card).toHaveAttribute("rel", /noreferrer/);

      expect(cspViolations).toEqual([]);
    } finally {
      await apiA.dispose();
      await apiB.dispose();
      await dispose();
    }
  });

  test("link preview image loads without CSP violation", async ({
    browser,
    playwright
  }, testInfo) => {
    test.setTimeout(KAKIOKI_CONFIG.testing.timeouts.test.long);
    const { api, page, cspViolations, dispose } = await setupCspTestEnvironment(
      browser,
      playwright,
      baseURL,
      testInfo
    );

    const apiA = await playwright.request.newContext({ baseURL });
    const apiB = await playwright.request.newContext({ baseURL });

    const nextImageResponses: { url(): string; status(): number }[] = [];
    page.on("response", (response) => {
      if (response.url().includes("/_next/image")) {
        nextImageResponses.push(response);
      }
    });

    const previewImage = "https://preview-images.example.test/pixel.png";
    const previewPng =
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

    await page.route("**/api/link-preview", async (route) => {
      const request = route.request();
      if (request.method() !== "POST") {
        await route.continue();
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          url: "https://example.com",
          type: "website",
          title: "Example",
          description: "A description",
          image: previewImage,
          domain: "example.com"
        })
      });
    });

    await page.route(
      "**/preview-images.example.test/pixel.png",
      async (route) => {
        await route.fulfill({
          status: 200,
          contentType: "image/png",
          body: Buffer.from(previewPng, "base64")
        });
      }
    );

    try {
      const { account: alice } = await createTestAccount(apiA, "la");
      const { account: bob } = await createTestAccount(apiB, "lb");
      await setupFriends(apiA, apiB, alice, bob);

      await signIn(page, alice);
      await expect(page).toHaveURL(/\/chat$/);

      await page.getByRole("button", { name: bob.username }).click();

      await expect(
        page.getByRole("textbox", { name: "Message" })
      ).toBeEnabled();

      await page
        .getByRole("textbox", { name: "Message" })
        .fill("https://example.com");

      await page.waitForResponse((res) =>
        res.url().includes("/api/link-preview")
      );

      const composerCard = page.getByRole("button", {
        name: /Open preview for/
      });
      await expect(composerCard.first()).toBeVisible();
      const composerImage = composerCard.first().locator("img").first();
      await expect(composerImage).toBeVisible();
      await expect
        .poll(
          async () =>
            await composerImage.evaluate(
              (img) => (img as HTMLImageElement).naturalWidth
            )
        )
        .toBeGreaterThan(0);

      await page.getByRole("button", { name: "Send message" }).click();

      const sentCard = page
        .getByRole("link", {
          name: /Open link preview for/
        })
        .first();
      await expect(sentCard).toBeVisible();
      await expect(sentCard).toHaveAttribute("target", "_blank");
      await expect(sentCard).toHaveAttribute("rel", /noopener/);
      await expect(sentCard).toHaveAttribute("rel", /noreferrer/);

      const sentImage = sentCard.locator("img").first();
      await expect(sentImage).toBeVisible();
      await expect
        .poll(
          async () =>
            await sentImage.evaluate(
              (img) => (img as HTMLImageElement).naturalWidth
            )
        )
        .toBeGreaterThan(0);

      const badImageResponses = nextImageResponses.filter(
        (response) => response.status() >= 400 && response.status() < 500
      );
      expect(badImageResponses).toEqual([]);

      expect(cspViolations).toEqual([]);
    } finally {
      await apiA.dispose();
      await apiB.dispose();
      await dispose();
    }
  });

  test("video attachment loads without CSP violation", async ({
    browser,
    playwright
  }, testInfo) => {
    test.setTimeout(KAKIOKI_CONFIG.testing.timeouts.test.long);
    const { api, page, cspViolations, dispose } = await setupCspTestEnvironment(
      browser,
      playwright,
      baseURL,
      testInfo
    );

    const apiA = await playwright.request.newContext({ baseURL });
    const apiB = await playwright.request.newContext({ baseURL });

    try {
      const { account: alice } = await createTestAccount(apiA, "vid");
      const { account: bob } = await createTestAccount(apiB, "vib");
      await setupFriends(apiA, apiB, alice, bob);

      await signIn(page, alice);
      await expect(page).toHaveURL(/\/chat$/);

      await page.getByRole("button", { name: bob.username }).click();

      const fileInput = page.locator('input[type="file"]').first();
      await expect(fileInput).toBeAttached();

      const videoBuffer = await readFile(
        "src/testing/fixtures/test-video.webm"
      );

      await fileInput.setInputFiles({
        name: "test.webm",
        mimeType: "video/webm",
        buffer: videoBuffer
      });

      await expect(
        page.locator('video[aria-label="Video preview 1"]')
      ).toBeVisible({ timeout: 15000 });

      await page.getByRole("textbox", { name: "Message" }).fill("video test");
      await page.getByRole("button", { name: "Send message" }).click();

      const messageLog = page.getByRole("log");
      await expect(messageLog.locator("video")).toBeVisible({ timeout: 10000 });
      await expect(messageLog.locator("video").first()).toHaveJSProperty(
        "readyState",
        4
      );

      expect(cspViolations).toEqual([]);
    } finally {
      await apiA.dispose();
      await apiB.dispose();
      await dispose();
    }
  });
});
