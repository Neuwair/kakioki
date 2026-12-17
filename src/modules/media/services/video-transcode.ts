import type { AudioCodec } from "mediabunny";
import type { EncodingCandidate } from "@/types/types-media";
import { KAKIOKI_CONFIG } from "@/config/kakioki-config";

function buildFileName(name: string, container: "webm" | "mp4"): string {
  const base = name.replace(/\.[^/.]+$/, "") || "video";
  return `${base}.${container}`;
}

async function validateOutput(
  result: File,
  candidate: EncodingCandidate,
  sourceVideoTrackCount: number,
  sourceAudioTrackCount: number
): Promise<void> {
  const { WEBM, MP4, BlobSource, Input } = await import("mediabunny");

  const mimeType = KAKIOKI_CONFIG.videoTranscode.mimeTypeForContainer(
    candidate.container
  );

  if (
    result.size === 0 ||
    result.type !== mimeType ||
    !result.name.toLowerCase().endsWith(`.${candidate.container}`)
  ) {
    throw new Error("Mediabunny produced an invalid output file");
  }

  const validationInput = new Input({
    formats: candidate.container === "webm" ? [WEBM] : [MP4],
    source: new BlobSource(result)
  });

  try {
    if (!(await validationInput.canRead())) {
      throw new Error("The generated file is not readable");
    }
    const resultFormat = await validationInput.getFormat();
    if (
      candidate.container === "webm"
        ? resultFormat !== WEBM
        : resultFormat !== MP4
    ) {
      throw new Error("The generated file is not in the selected container");
    }

    const [outputVideoTracks, outputAudioTracks] = await Promise.all([
      validationInput.getVideoTracks(),
      validationInput.getAudioTracks()
    ]);
    if (
      outputVideoTracks.length !== sourceVideoTrackCount ||
      outputAudioTracks.length !== sourceAudioTrackCount
    ) {
      throw new Error("The output did not preserve all video and audio tracks");
    }

    const [videoCodecs, audioCodecs] = await Promise.all([
      Promise.all(outputVideoTracks.map((track) => track.getCodec())),
      Promise.all(outputAudioTracks.map((track) => track.getCodec()))
    ]);
    if (videoCodecs.some((codec) => codec !== candidate.videoCodec)) {
      throw new Error(
        `The generated output does not contain ${candidate.videoCodec} video`
      );
    }
    if (candidate.audioCodec) {
      if (audioCodecs.some((codec) => codec !== candidate.audioCodec)) {
        throw new Error(
          `The generated output does not contain ${candidate.audioCodec} audio`
        );
      }
    }
  } finally {
    validationInput.dispose();
  }
}

export async function transcodeWithMediabunny(
  file: File,
  settings: {
    width: number;
    height: number;
    fps: number;
    videoBitsPerSecond: number;
    audioBitsPerSecond: number;
    numberOfChannels?: number;
    sampleRate?: number;
  },
  candidate: EncodingCandidate
): Promise<File> {
  const {
    ALL_FORMATS,
    BlobSource,
    BufferTarget,
    Conversion,
    Input,
    Output,
    Mp4OutputFormat,
    WebMOutputFormat
  } = await import("mediabunny");

  const input = new Input({
    formats: ALL_FORMATS,
    source: new BlobSource(file)
  });

  try {
    if (!(await input.canRead())) {
      throw new Error("Mediabunny cannot read this video format");
    }

    const videoTracks = await input.getVideoTracks();
    const audioTracks = await input.getAudioTracks();
    if (videoTracks.length === 0) {
      throw new Error("The input contains no video track");
    }
    if (audioTracks.length > 0 && !candidate.audioCodec) {
      throw new Error("A source with audio requires a compatible audio codec");
    }
    if (audioTracks.length === 0 && candidate.audioCodec) {
      throw new Error("Invalid audio configuration for a video-only source");
    }

    const target = new BufferTarget();
    const format =
      candidate.container === "webm"
        ? new WebMOutputFormat()
        : new Mp4OutputFormat();
    const output = new Output({ format, target });
    const mimeType = KAKIOKI_CONFIG.videoTranscode.mimeTypeForContainer(
      candidate.container
    );

    if (
      output.format.mimeType !== mimeType ||
      output.format.fileExtension !== `.${candidate.container}`
    ) {
      throw new Error(
        `Mediabunny did not configure ${candidate.container.toUpperCase()} output`
      );
    }

    const conversion = await Conversion.init({
      input,
      output,
      tracks: "all",
      copy: false,
      video: {
        codec: candidate.videoCodec,
        quality: settings.videoBitsPerSecond,
        width: settings.width,
        height: settings.height,
        fit: "contain",
        frameRate: settings.fps,
        forceTranscode: true
      },
      ...(audioTracks.length > 0
        ? {
            audio: {
              codec: candidate.audioCodec as AudioCodec,
              quality: settings.audioBitsPerSecond,
              numberOfChannels: settings.numberOfChannels,
              sampleRate: settings.sampleRate,
              forceTranscode: true
            }
          }
        : {}),
      showWarnings: false
    });

    const discardedMediaTracks = conversion.discardedTracks.filter(
      ({ track }) => track.type === "video" || track.type === "audio"
    );
    if (!conversion.isValid || discardedMediaTracks.length > 0) {
      const reasons = discardedMediaTracks.map(({ reason }) => reason);
      throw new Error(
        `Mediabunny rejected a required media track${reasons.length ? `: ${reasons.join(", ")}` : ""}`
      );
    }

    await conversion.execute();

    const outputBuffer = target.buffer;
    if (!outputBuffer || outputBuffer.byteLength === 0) {
      throw new Error("Mediabunny produced an empty output");
    }

    const result = new File(
      [outputBuffer],
      buildFileName(file.name, candidate.container),
      {
        type: mimeType,
        lastModified: file.lastModified
      }
    );

    await validateOutput(
      result,
      candidate,
      videoTracks.length,
      audioTracks.length
    );

    return result;
  } finally {
    input.dispose();
  }
}
