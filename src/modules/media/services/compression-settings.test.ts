import { describe, expect, it } from "vitest";
import {
  applyBackoff,
  ensureEvenDimension,
  resolveCompressionSettings
} from "./compression-settings";

describe("ensureEvenDimension", () => {
  it("rounds odd dimensions down to the nearest even value", () => {
    expect(ensureEvenDimension(203, 100)).toBe(202);
    expect(ensureEvenDimension(201, 200)).toBe(200);
  });

  it("keeps even dimensions and clamps up to the minimum", () => {
    expect(ensureEvenDimension(200, 200)).toBe(200);
    expect(ensureEvenDimension(199, 200)).toBe(200);
    expect(ensureEvenDimension(101, 200)).toBe(200);
  });
});

describe("resolveCompressionSettings bitrate estimation", () => {
  const options = { maxBytes: 360448 };
  const metadata = { width: 1280, height: 720, duration: 1 };

  it("caps the target bitrate by the configured target", () => {
    const resolved = resolveCompressionSettings(options, metadata);
    expect(resolved.targetBitrate).toBe(900000);
  });

  it("caps the target bitrate by the size budget for longer durations", () => {
    const resolved = resolveCompressionSettings(options, {
      ...metadata,
      duration: 10
    });
    expect(resolved.targetBitrate).toBe(209715);
  });

  it("never drops below the minimum bitrate", () => {
    const resolved = resolveCompressionSettings(options, {
      ...metadata,
      duration: 100
    });
    expect(resolved.targetBitrate).toBe(180000);
  });
});

describe("applyBackoff", () => {
  it("applies the 0.7/0.6 factors without the extra 0.8 before attempt 2", () => {
    const minimums = { minWidth: 1, minHeight: 1, minBitrate: 1 };
    expect(
      applyBackoff({ width: 11, height: 11, bitrate: 11 }, 0, minimums)
    ).toEqual({
      width: 7,
      height: 7,
      bitrate: 6
    });
    expect(
      applyBackoff({ width: 7, height: 7, bitrate: 6 }, 1, minimums)
    ).toEqual({
      width: 4,
      height: 4,
      bitrate: 3
    });
  });

  it("applies the extra 0.8 as a separate floor from attempt 2 onward", () => {
    const minimums = { minWidth: 1, minHeight: 1, minBitrate: 1 };
    expect(
      applyBackoff({ width: 11, height: 11, bitrate: 11 }, 2, minimums)
    ).toEqual({
      width: 7,
      height: 7,
      bitrate: 4
    });
  });

  it("clamps every dimension and the bitrate to their minimums", () => {
    const minimums = { minWidth: 10, minHeight: 10, minBitrate: 100 };
    expect(
      applyBackoff({ width: 5, height: 5, bitrate: 5 }, 0, minimums)
    ).toEqual({
      width: 10,
      height: 10,
      bitrate: 100
    });
  });

  it("produces the exact backoff sequence across attempts", () => {
    const minimums = { minWidth: 200, minHeight: 200, minBitrate: 180000 };
    let state = { width: 1280, height: 720, bitrate: 900000 };
    const sequence = [];
    for (let attempt = 0; attempt < 5; attempt++) {
      state = applyBackoff(state, attempt, minimums);
      sequence.push(state);
    }
    expect(sequence).toEqual([
      { width: 896, height: 503, bitrate: 540000 },
      { width: 627, height: 352, bitrate: 324000 },
      { width: 438, height: 246, bitrate: 180000 },
      { width: 306, height: 200, bitrate: 180000 },
      { width: 214, height: 200, bitrate: 180000 }
    ]);
  });
});
