import { KAKIOKI_CONFIG } from "@/config/kakioki-config";
import type { EncodingCandidate } from "@/types/types-media";
import type { AudioCodec, VideoCodec } from "mediabunny";
import { resolveNumberOfChannels } from "./compression-settings";

const DEFAULT_AUDIO_SAMPLE_RATE =
  KAKIOKI_CONFIG.videoCompression.audioSampleRate;

const {
  candidateCache,
  webmVideoPreference,
  webmAudioPreference,
  mp4VideoPreference,
  mp4AudioPreference
} = KAKIOKI_CONFIG.encoding;

const webmVideoPrefs = webmVideoPreference as readonly VideoCodec[];
const webmAudioPrefs = webmAudioPreference as readonly AudioCodec[];
const mp4VideoPrefs = mp4VideoPreference as readonly VideoCodec[];
const mp4AudioPrefs = mp4AudioPreference as readonly AudioCodec[];

export async function negotiateEncodingCandidates(
  settings: {
    width: number;
    height: number;
    fps: number;
    videoBitsPerSecond: number;
    audioBitsPerSecond: number;
  },
  hasAudio: boolean,
  numberOfChannels: number | undefined
): Promise<EncodingCandidate[]> {
  const {
    Mp4OutputFormat,
    WebMOutputFormat,
    getEncodableVideoCodecs,
    getEncodableAudioCodecs
  } = await import("mediabunny");

  const cacheKey = [
    settings.width,
    settings.height,
    settings.fps,
    settings.videoBitsPerSecond,
    settings.audioBitsPerSecond,
    hasAudio ? "audio" : "video",
    numberOfChannels ?? "unknown",
    DEFAULT_AUDIO_SAMPLE_RATE
  ].join(":");

  const cached = candidateCache.get(cacheKey);
  if (cached) return cached;

  const webmFormat = new WebMOutputFormat();
  const mp4Format = new Mp4OutputFormat();

  const videoOptions = {
    width: settings.width,
    height: settings.height,
    frameRate: settings.fps
  };

  const audioOptions = {
    numberOfChannels: resolveNumberOfChannels(numberOfChannels),
    sampleRate: DEFAULT_AUDIO_SAMPLE_RATE
  };

  const [webmVideoCodecs, mp4VideoCodecs, webmAudioCodecs, mp4AudioCodecs] =
    await Promise.all([
      getEncodableVideoCodecs(
        webmFormat
          .getSupportedVideoCodecs()
          .filter((codec) => webmVideoPrefs.includes(codec)),
        videoOptions
      ),
      getEncodableVideoCodecs(
        mp4Format
          .getSupportedVideoCodecs()
          .filter((codec) => mp4VideoPrefs.includes(codec)),
        videoOptions
      ),
      hasAudio
        ? getEncodableAudioCodecs(
            webmFormat
              .getSupportedAudioCodecs()
              .filter((codec) => webmAudioPrefs.includes(codec)),
            audioOptions
          )
        : Promise.resolve([] as AudioCodec[]),
      hasAudio
        ? getEncodableAudioCodecs(
            mp4Format
              .getSupportedAudioCodecs()
              .filter((codec) => mp4AudioPrefs.includes(codec)),
            audioOptions
          )
        : Promise.resolve([] as AudioCodec[])
    ]);

  const webmVideoSet = new Set(webmVideoCodecs);
  const mp4VideoSet = new Set(mp4VideoCodecs);
  const webmAudioSet = new Set(webmAudioCodecs);
  const mp4AudioSet = new Set(mp4AudioCodecs);

  const candidates: EncodingCandidate[] = [];

  for (const videoCodec of webmVideoPrefs) {
    if (!webmVideoSet.has(videoCodec)) continue;

    if (!hasAudio) {
      candidates.push({ container: "webm", videoCodec });
      continue;
    }

    for (const audioCodec of webmAudioPrefs) {
      if (webmAudioSet.has(audioCodec)) {
        candidates.push({
          container: "webm",
          videoCodec,
          audioCodec
        });
      }
    }
  }

  for (const videoCodec of mp4VideoPrefs) {
    if (!mp4VideoSet.has(videoCodec)) continue;

    if (!hasAudio) {
      candidates.push({ container: "mp4", videoCodec });
      continue;
    }

    for (const audioCodec of mp4AudioPrefs) {
      if (mp4AudioSet.has(audioCodec)) {
        candidates.push({
          container: "mp4",
          videoCodec,
          audioCodec
        });
      }
    }
  }

  candidateCache.set(cacheKey, candidates);

  return candidates;
}
