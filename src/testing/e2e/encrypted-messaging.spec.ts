import { KAKIOKI_CONFIG } from "@/config/kakioki-config";
import {
  clearStoredPrivateKey,
  deriveSharedKey,
  encryptTextWithSharedKey,
  ensurePrivateKey
} from "@/lib/client/helpers/helper-libsodium";
import { createTestAccount, signIn } from "@/testing/helpers/e2e-auth";
import { baseURL } from "@/testing/helpers/test-server";
import { expect, test } from "@playwright/test";
import sodium from "libsodium-wrappers-sumo";
import { randomUUID } from "node:crypto";

test("two authenticated browser sessions exchange only encrypted realtime payloads", async ({
  browser,
  playwright
}) => {
  test.setTimeout(KAKIOKI_CONFIG.testing.timeouts.test.long);
  const apiA = await playwright.request.newContext({ baseURL });
  const apiB = await playwright.request.newContext({ baseURL });
  const apiOutsider = await playwright.request.newContext({ baseURL });
  const contextA = await browser.newContext();
  const contextB = await browser.newContext();

  clearStoredPrivateKey();

  try {
    const { account: alice } = await createTestAccount(apiA, "a");
    const { account: bob } = await createTestAccount(apiB, "b");
    await createTestAccount(apiOutsider, "c");

    const requestResponse = await apiA.post("/api/friend/request", {
      data: { toUserId: bob.id }
    });
    expect(requestResponse.ok()).toBe(true);
    const acceptResponse = await apiB.patch("/api/friend/request", {
      data: { fromUserId: alice.id }
    });
    expect(acceptResponse.ok()).toBe(true);

    await sodium.ready;
    await ensurePrivateKey(
      alice.password,
      alice.authSalt,
      alice.secretKeyEncrypted
    );
    const sharedKey = await deriveSharedKey(
      alice.id,
      bob.id,
      bob.publicKey,
      alice.publicKey
    );
    const seedPlaintext = `seed-${randomUUID()}`;
    const seedEncrypted = await encryptTextWithSharedKey(
      sharedKey,
      seedPlaintext
    );
    const seedResponse = await apiA.post("/api/chat/send", {
      data: {
        toUserId: bob.id,
        clientMessageId: randomUUID(),
        ciphertext: seedEncrypted.ciphertext,
        nonce: seedEncrypted.nonce
      }
    });
    expect(seedResponse.ok()).toBe(true);
    const { threadId } = await seedResponse.json();

    const outsiderThreadResponse = await apiOutsider.get(
      `/api/chat/${threadId}`
    );
    expect([403, 404]).toContain(outsiderThreadResponse.status());

    const pageA = await contextA.newPage();
    const pageB = await contextB.newPage();
    const receivedFrames: string[] = [];
    pageB.on("websocket", (socket) => {
      socket.on("framereceived", (frame) => {
        receivedFrames.push(
          typeof frame.payload === "string"
            ? frame.payload
            : frame.payload.toString("utf8")
        );
      });
    });

    await Promise.all([signIn(pageA, alice), signIn(pageB, bob)]);
    await Promise.all([
      pageA
        .getByRole("button", {
          name: bob.username
        })
        .click(),
      pageB
        .getByRole("button", {
          name: alice.username
        })
        .click()
    ]);
    await expect(pageB.getByText(seedPlaintext, { exact: true })).toBeVisible();
    await expect(pageA.getByRole("textbox", { name: "Message" })).toBeEnabled();
    await expect(pageB.getByRole("textbox", { name: "Message" })).toBeEnabled();

    const plaintext = `private-message-${randomUUID()}`;
    const sendRequestPromise = pageA.waitForRequest(
      (request) =>
        request.url().endsWith("/api/chat/send") && request.method() === "POST"
    );
    const sendResponsePromise = pageA.waitForResponse(
      (response) =>
        response.url().endsWith("/api/chat/send") &&
        response.request().method() === "POST"
    );
    await pageA.getByRole("textbox", { name: "Message" }).fill(plaintext);
    await pageA.getByRole("button", { name: "Send message" }).click();
    const [sendRequest, sendResponse] = await Promise.all([
      sendRequestPromise,
      sendResponsePromise
    ]);
    const sentPayload = JSON.parse(sendRequest.postData() ?? "{}") as {
      ciphertext: string;
      nonce: string;
      clientMessageId: string;
    };
    expect(sentPayload.ciphertext).toBeTruthy();
    expect(sentPayload.ciphertext).not.toContain(plaintext);
    expect(sendResponse.ok()).toBe(true);

    await expect(pageB.getByText(plaintext, { exact: true })).toBeVisible();
    const historyResponse = await apiA.get(`/api/chat/${threadId}`);
    expect(historyResponse.ok()).toBe(true);
    const history = await historyResponse.json();
    const persistedMessage = history.messages.find(
      (message: { clientMessageId: string }) =>
        message.clientMessageId === sentPayload.clientMessageId
    );
    expect(persistedMessage?.ciphertext).toBe(sentPayload.ciphertext);
    expect(JSON.stringify(persistedMessage)).not.toContain(plaintext);
    await expect
      .poll(() =>
        receivedFrames.some((frame) => frame.includes(sentPayload.ciphertext))
      )
      .toBe(true);
    expect(receivedFrames.some((frame) => frame.includes(plaintext))).toBe(
      false
    );
  } finally {
    clearStoredPrivateKey();
    await Promise.all([
      contextA.close(),
      contextB.close(),
      apiA.dispose(),
      apiB.dispose(),
      apiOutsider.dispose()
    ]);
  }
});
