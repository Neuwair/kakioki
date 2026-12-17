import {
  KAKIOKI_CONFIG,
  getMediaUploadMaxBytes
} from "@/config/kakioki-config";
import type {
  VideoCompressionOptions,
  ResolvedCompressionSettings,
  BackoffState,
  BackoffMinimums
} from "@/types/types-media";
import type { VideoMetadata } from "@/types/types-media";

const PREFERRED_MAX_BYTES = KAKIOKI_CONFIG.videoCompression.maxBytes;
const SIZE_MARGIN_BYTES = KAKIOKI_CONFIG.videoCompression.sizeMarginBytes;
const DEFAULT_MAX_BYTES = getMediaUploadMaxBytes("video");
const DEFAULT_MAX_ATTEMPTS = KAKIOKI_CONFIG.videoCompression.maxAttempts;
const DEFAULT_TARGET_BITRATE = KAKIOKI_CONFIG.videoCompression.targetBitrateHz;
const DEFAULT_MIN_BITRATE = KAKIOKI_CONFIG.videoCompression.minBitrateHz;
const DEFAULT_AUDIO_BITRATE = KAKIOKI_CONFIG.videoCompression.audioBitrateHz;
const DEFAULT_FPS = KAKIOKI_CONFIG.videoCompression.fps;
const DEFAULT_MAX_DIMENSION = KAKIOKI_CONFIG.videoCompression.maxDimension;
const DEFAULT_MIN_DIMENSION = KAKIOKI_CONFIG.videoCompression.minDimension;
const MIN_BYTES = KAKIOKI_CONFIG.videoCompression.minBytes;

export function ensureEvenDimension(value: number, minimum: number): number {
  const clamped = Math.max(minimum, Math.floor(value));
  const even = clamped - (clamped % 2);
  return even <= 0 ? minimum : even;
}

function estimateBitrate(
  duration: number,
  maxBytes: number,
  target: number,
  minimum: number
): number {
  const safeDuration = Math.max(duration, 0.1);
  const bySize = Math.floor((maxBytes * 8) / safeDuration);
  const capped = Math.min(target, bySize);
  return Math.max(minimum, capped);
}

export function resolveNumberOfChannels(numberOfChannels?: number): number {
  return numberOfChannels && numberOfChannels > 0
    ? Math.min(numberOfChannels, 2)
    : 2;
}

export function resolveCompressionSettings(
  options: VideoCompressionOptions,
  metadata: VideoMetadata
): ResolvedCompressionSettings {
  const requestedBytes = options.maxBytes ?? DEFAULT_MAX_BYTES;
  const uploadLimit = Math.min(requestedBytes, DEFAULT_MAX_BYTES);
  const hardLimitBytes = Math.max(MIN_BYTES, uploadLimit - SIZE_MARGIN_BYTES);
  const preferredBytes = Math.min(
    hardLimitBytes,
    Math.max(MIN_BYTES, PREFERRED_MAX_BYTES - SIZE_MARGIN_BYTES)
  );
  const maxAttempts = options.maxAttempts ?? DEFAULT_MAX_ATTEMPTS;
  const maxWidth = options.maxWidth ?? DEFAULT_MAX_DIMENSION;
  const maxHeight = options.maxHeight ?? DEFAULT_MAX_DIMENSION;
  const minWidth = options.minWidth ?? DEFAULT_MIN_DIMENSION;
  const minHeight = options.minHeight ?? DEFAULT_MIN_DIMENSION;
  const minBitrate = options.minBitrate ?? DEFAULT_MIN_BITRATE;
  const audioBitrate = options.audioBitrate ?? DEFAULT_AUDIO_BITRATE;
  const fps = options.fps ?? DEFAULT_FPS;
  const targetBitrate = estimateBitrate(
    metadata.duration,
    preferredBytes,
    options.targetBitrate ?? DEFAULT_TARGET_BITRATE,
    minBitrate
  );
  const width = Math.min(metadata.width, maxWidth);
  const height = Math.min(metadata.height, maxHeight);

  return {
    hardLimitBytes,
    preferredBytes,
    maxAttempts,
    minWidth,
    minHeight,
    minBitrate,
    audioBitrate,
    fps,
    targetBitrate,
    width,
    height
  };
}

export function applyBackoff(
  current: BackoffState,
  attempt: number,
  minimums: BackoffMinimums
): BackoffState {
  const width = Math.max(minimums.minWidth, Math.floor(current.width * 0.7));
  const height = Math.max(minimums.minHeight, Math.floor(current.height * 0.7));
  let bitrate = Math.max(
    minimums.minBitrate,
    Math.floor(current.bitrate * 0.6)
  );
  if (attempt >= 2) {
    bitrate = Math.max(minimums.minBitrate, Math.floor(bitrate * 0.8));
  }
  return { width, height, bitrate };
}
