// @vitest-environment jsdom

import { render } from "@testing-library/react";
import React from "react";
import { describe, expect, it } from "vitest";
import { UserAvatar } from "./avatar-design";

const SECRET_AVATAR = "/api/media/asset/secret-avatar-client";

describe("UserAvatar when blockedByFriend", () => {
  it("renders only the default FontAwesome avatar even if an avatarUrl is present", () => {
    const { container } = render(
      React.createElement(UserAvatar, {
        avatarUrl: SECRET_AVATAR,
        username: "subject",
        blockedByFriend: true
      })
    );

    expect(container.innerHTML).not.toContain(SECRET_AVATAR);
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector('[data-icon="user"]')).not.toBeNull();
  });

  it("renders the avatar image when not blocked", () => {
    const { container } = render(
      React.createElement(UserAvatar, {
        avatarUrl: SECRET_AVATAR,
        username: "subject"
      })
    );

    expect(container.querySelector("img")).not.toBeNull();
  });
});
