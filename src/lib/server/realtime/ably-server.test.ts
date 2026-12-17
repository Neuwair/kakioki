import { describe, expect, it } from "vitest";
import { buildAblyCapability } from "./ably-server";

describe("Ably capability", () => {
  it("grants access only to the authenticated user's thread channels", () => {
    const capability = buildAblyCapability(27, ["thread-a", "thread-b"]);

    expect(capability).toEqual({
      "user:chat:27": ["subscribe"],
      "user:27:friends": ["subscribe"],
      "user:lifecycle:27": ["subscribe"],
      "app:presence": ["subscribe", "presence", "publish"],
      "chat:thread:thread-a": ["subscribe"],
      "chat:status:thread-a": ["subscribe"],
      "chat:control:thread-a": ["subscribe"],
      "chat:thread:thread-b": ["subscribe"],
      "chat:status:thread-b": ["subscribe"],
      "chat:control:thread-b": ["subscribe"]
    });
    expect(Object.keys(capability)).not.toContain("chat:thread:*");
  });
});
