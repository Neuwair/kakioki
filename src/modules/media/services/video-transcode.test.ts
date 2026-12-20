import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import type { EncodingCandidate } from "@/types/types-media";

const mockConversionInit = vi.fn();
const mockConversionExecute = vi.fn();
const mockInputCanRead = vi.fn();
const mockInputGetVideoTracks = vi.fn();
const mockInputGetAudioTracks = vi.fn();
const mockInputDispose = vi.fn();
const mockInputGetFormat = vi.fn();
const mockInputGetNumberOfChannels = vi.fn();
const mockBufferTarget = { buffer: new ArrayBuffer(100) };
const mockOutputFormatMimeType = "video/webm";
const mockOutputFormatFileExtension = ".webm";

const WEBM = "WEBM";
const MP4 = "MP4";

class MockInput {
  canRead = mockInputCanRead;
  getVideoTracks = mockInputGetVideoTracks;
  getAudioTracks = mockInputGetAudioTracks;
  dispose = mockInputDispose;
  getFormat = mockInputGetFormat;
  getNumberOfChannels = mockInputGetNumberOfChannels;
}

class MockBufferTarget {
  buffer = mockBufferTarget;
}

class MockOutput {
  format = {
    mimeType: mockOutputFormatMimeType,
    fileExtension: mockOutputFormatFileExtension
  };
}

class MockConversion {
  static init = mockConversionInit;
}

vi.mock("mediabunny", () => ({
  ALL_FORMATS: [],
  BlobSource: vi.fn(),
  BufferTarget: MockBufferTarget,
  Conversion: MockConversion,
  Input: MockInput,
  Output: MockOutput,
  Mp4OutputFormat: vi.fn(),
  WebMOutputFormat: vi.fn(),
  WEBM,
  MP4
}));

const mockFile = new File(["test"], "test.webm", { type: "video/webm" });
const mockCandidate: EncodingCandidate = {
  container: "webm",
  videoCodec: "vp9",
  audioCodec: "opus"
};

const mockSettings = {
  width: 1280,
  height: 720,
  fps: 30,
  videoBitsPerSecond: 1000000,
  audioBitsPerSecond: 128000,
  numberOfChannels: 2,
  sampleRate: 48000
};

const mockVideoTrack = {
  getCodec: vi.fn().mockResolvedValue("vp9"),
  getNumberOfChannels: vi.fn().mockResolvedValue(2)
};
const mockAudioTrack = { getCodec: vi.fn().mockResolvedValue("opus") };

describe("transcodeWithMediabunny", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    mockInputCanRead.mockResolvedValue(true);
    mockInputGetVideoTracks.mockResolvedValue([mockVideoTrack]);
    mockInputGetAudioTracks.mockResolvedValue([mockAudioTrack]);

    mockConversionInit.mockResolvedValue({
      discardedTracks: [],
      isValid: true,
      execute: mockConversionExecute
    });
    mockConversionExecute.mockResolvedValue(undefined);

    mockInputGetFormat.mockResolvedValue(WEBM);
    mockInputGetNumberOfChannels.mockResolvedValue(2);
  });

  afterEach(() => {
    vi.resetAllMocks();
  });

  it("passes video.bitrate and audio.bitrate as numbers, not quality", async () => {
    const { transcodeWithMediabunny } = await import("./video-transcode");

    await transcodeWithMediabunny(mockFile, mockSettings, mockCandidate);

    expect(mockConversionInit).toHaveBeenCalledTimes(1);
    const initOptions = mockConversionInit.mock.calls[0][0];

    expect(initOptions.video).toBeDefined();
    expect(initOptions.video.bitrate).toBe(mockSettings.videoBitsPerSecond);
    expect(initOptions.video.quality).toBeUndefined();

    expect(initOptions.audio).toBeDefined();
    expect(initOptions.audio.bitrate).toBe(mockSettings.audioBitsPerSecond);
    expect(initOptions.audio.quality).toBeUndefined();
  });
});
