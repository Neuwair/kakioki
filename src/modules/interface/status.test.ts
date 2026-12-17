// @vitest-environment jsdom

import { render } from "@testing-library/react";
import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const hoisted = vi.hoisted(() => ({
  mockUseUserPresence: vi.fn()
}));

vi.mock("@/lib/client/logic/realtime-user-presence", () => ({
  useUserPresence: hoisted.mockUseUserPresence
}));

import { UserPresenceStatus } from "./status";

beforeEach(() => {
  vi.clearAllMocks();
  hoisted.mockUseUserPresence.mockImplementation(
    (_userId: number | null, enabled = true) =>
      enabled
        ? { status: "online", isReady: true, isPermanent: false }
        : { status: "offline", isReady: false, isPermanent: false }
  );
});

describe("UserPresenceStatus when blockedByFriend", () => {
  it("renders the static Offline placeholder and does not subscribe to presence", () => {
    const { container } = render(
      React.createElement(UserPresenceStatus, {
        userId: 2,
        blockedByFriend: true,
        hasRecentlySentMessage: true
      })
    );

    expect(hoisted.mockUseUserPresence).toHaveBeenCalledWith(2, false);
    expect(container.textContent).toContain("Offline");
    expect(container.textContent).not.toContain("Online");
    expect(
      container.querySelector('[data-testid="current-status"]')
    ).not.toBeNull();
  });

  it("returns to live status after unblock (blockedByFriend flips false)", () => {
    const { container, rerender } = render(
      React.createElement(UserPresenceStatus, {
        userId: 2,
        blockedByFriend: true
      })
    );
    expect(container.textContent).toContain("Offline");

    rerender(
      React.createElement(UserPresenceStatus, {
        userId: 2,
        blockedByFriend: false
      })
    );

    expect(hoisted.mockUseUserPresence).toHaveBeenLastCalledWith(2, true);
    expect(container.textContent).toContain("Online");
  });

  it("shows live status when not blocked", () => {
    const { container } = render(
      React.createElement(UserPresenceStatus, { userId: 2 })
    );

    expect(hoisted.mockUseUserPresence).toHaveBeenCalledWith(2, true);
    expect(container.textContent).toContain("Online");
  });
});
