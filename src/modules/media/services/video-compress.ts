import { KAKIOKI_CONFIG } from "@/config/kakioki-config";
import {
  applyBackoff,
  ensureEvenDimension,
  resolveCompressionSettings,
  resolveNumberOfChannels
} from "./compression-settings";
import { negotiateEncodingCandidates } from "./codec-negotiation";
import { inspectAudioTracks, loadMetadata } from "./video-metadata";
import { transcodeWithMediabunny } from "./video-transcode";
import type {
  EncodingCandidate,
  VideoCompressionOptions,
  VideoMetadata
} from "@/types/types-media";

export type { VideoCompressionOptions };

export type VideoCompressionResult =
  | { success: true; file: File }
  | {
      success: false;
      error: string;
      reason: "unsupported" | "metadata" | "no-encoder" | "conversion" | "size";
    };

function isClientEnvironment(): boolean {
  return typeof window !== "undefined" && typeof document !== "undefined";
}

export function isVideoFile(file: File): boolean {
  const fileName = file.name.toLowerCase();
  return (
    file.type.toLowerCase().startsWith("video/") ||
    KAKIOKI_CONFIG.videoProcessing.allowedExtensions.some((extension) =>
      fileName.endsWith(extension)
    )
  );
}

export async function compressVideoFile(
  file: File,
  options: VideoCompressionOptions = {}
): Promise<VideoCompressionResult> {
  if (!isClientEnvironment()) {
    return {
      success: false,
      error: "Video compression is unavailable",
      reason: "unsupported"
    };
  }
  if (!isVideoFile(file)) {
    return {
      success: false,
      error: "Unsupported video file",
      reason: "unsupported"
    };
  }

  let metadata: VideoMetadata | null;
  try {
    metadata = await loadMetadata(file);
  } catch (error) {
    console.error("[VideoMetadata] Error reading the video file", error);
    return {
      success: false,
      error: "Could not read the video file",
      reason: "metadata"
    };
  }
  if (!metadata) {
    return {
      success: false,
      error: "The video metadata is invalid",
      reason: "metadata"
    };
  }

  const {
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
  } = resolveCompressionSettings(options, metadata);

  const inspection = await inspectAudioTracks(file);
  if (!inspection.ok) {
    if (inspection.reason === "unsupported") {
      return {
        success: false,
        error: "Mediabunny cannot read this video format",
        reason: "unsupported"
      };
    }
    return {
      success: false,
      error: "Could not inspect the video tracks",
      reason: "metadata"
    };
  }
  const hasAudio = inspection.hasAudio;
  const numberOfChannels = inspection.numberOfChannels;

  let candidates: EncodingCandidate[];
  try {
    candidates = await negotiateEncodingCandidates(
      {
        width: ensureEvenDimension(width, minWidth),
        height: ensureEvenDimension(height, minHeight),
        fps,
        videoBitsPerSecond: targetBitrate,
        audioBitsPerSecond: audioBitrate
      },
      hasAudio,
      numberOfChannels
    );
  } catch (error) {
    console.error(
      "[EncodingCandidate] Error determining supported video codecs",
      error
    );
    return {
      success: false,
      error: "Could not determine supported video codecs",
      reason: "no-encoder"
    };
  }

  if (candidates.length === 0) {
    console.error(
      "[CodecsCandidates] No compatible codecs candidates available"
    );
    return {
      success: false,
      error: hasAudio
        ? "No compatible video and audio encoders are available"
        : "No compatible video encoder is available",
      reason: "no-encoder"
    };
  }

  let sawConvertedOversize = false;
  let sawConversionFailure = false;
  let smallestAcceptable: File | null = null;

  for (const candidate of candidates) {
    let candidateWidth = width;
    let candidateHeight = height;
    let candidateBitrate = targetBitrate;

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      const scaledWidth = ensureEvenDimension(candidateWidth, minWidth);
      const scaledHeight = ensureEvenDimension(candidateHeight, minHeight);

      try {
        const result = await transcodeWithMediabunny(
          file,
          {
            width: scaledWidth,
            height: scaledHeight,
            fps,
            videoBitsPerSecond: candidateBitrate,
            audioBitsPerSecond: audioBitrate,
            numberOfChannels: resolveNumberOfChannels(numberOfChannels),
            sampleRate: KAKIOKI_CONFIG.videoCompression.audioSampleRate
          },
          candidate
        );

        if (result.size <= preferredBytes) {
          return { success: true, file: result };
        }

        sawConvertedOversize = true;

        if (
          result.size <= hardLimitBytes &&
          (!smallestAcceptable || result.size < smallestAcceptable.size)
        ) {
          smallestAcceptable = result;
        }
      } catch (error) {
        console.error(
          "[ConversionCandidate] error conversion candidate failed",
          error
        );
        sawConversionFailure = true;
      }

      const next = applyBackoff(
        {
          width: candidateWidth,
          height: candidateHeight,
          bitrate: candidateBitrate
        },
        attempt,
        { minWidth, minHeight, minBitrate }
      );
      candidateWidth = next.width;
      candidateHeight = next.height;
      candidateBitrate = next.bitrate;
    }
  }

  if (smallestAcceptable) {
    return { success: true, file: smallestAcceptable };
  }

  return {
    success: false,
    error: "The video could not be converted within the upload size limit",
    reason:
      sawConvertedOversize && !sawConversionFailure ? "size" : "conversion"
  };
}
