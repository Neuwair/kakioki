import { describe, expect, it } from "vitest";
import { buildContentDisposition } from "@/lib/server/media/content-disposition";

describe("buildContentDisposition", () => {
  it("builds correct disposition for safe MIME type with unicode filename", () => {
    const disposition = buildContentDisposition("image/png", '日本語 "x".png');
    expect(disposition).toContain('inline; filename="___ x.png"');
    expect(disposition).toContain(
      "filename*=UTF-8''%E6%97%A5%E6%9C%AC%E8%AA%9E%20%22x%22.png"
    );
  });

  it("builds correct disposition for unsafe MIME type", () => {
    const disposition = buildContentDisposition("application/pdf", "test.pdf");
    expect(disposition).toContain('attachment; filename="test.pdf"');
    expect(disposition).toContain("filename*=UTF-8''test.pdf");
  });

  it("handles special characters in filename* encoding", () => {
    const disposition = buildContentDisposition(
      "image/png",
      "test'()*file.png"
    );
    expect(disposition).toContain("filename*=UTF-8''test%27%28%29%2Afile.png");
  });

  it("does not throw when setting on Headers", () => {
    const headers = new Headers();
    const disposition = buildContentDisposition("image/png", '日本語 "x".png');
    expect(() => headers.set("Content-Disposition", disposition)).not.toThrow();
    expect(headers.get("Content-Disposition")).toBe(disposition);
  });

  it("strips backslashes and double quotes from ASCII fallback", () => {
    const disposition = buildContentDisposition("image/png", 'test\\"file.png');
    expect(disposition).toContain('filename="testfile.png"');
  });

  it("replaces control characters with underscore", () => {
    const disposition = buildContentDisposition(
      "image/png",
      "test\x00\x1F\x7Ffile.png"
    );
    expect(disposition).toContain('filename="test___file.png"');
  });
});
