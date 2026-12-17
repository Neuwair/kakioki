import type { AudioInspection, VideoMetadata } from "@/types/types-media";

function waitForEvent(target: EventTarget, event: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const cleanup = () => {
      target.removeEventListener(event, onEvent);
      target.removeEventListener("error", onError as EventListener);
    };
    const onEvent = () => {
      cleanup();
      resolve();
    };
    const onError = (error: Event) => {
      cleanup();
      if (error instanceof ErrorEvent && error.error) {
        reject(error.error);
      } else {
        reject(new Error("Media metadata could not be loaded"));
      }
    };
    target.addEventListener(event, onEvent, { once: true });
    target.addEventListener("error", onError as EventListener, { once: true });
  });
}

export async function loadMetadata(file: File): Promise<VideoMetadata | null> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const video = document.createElement("video");
    video.preload = "metadata";
    video.src = objectUrl;
    video.muted = true;
    video.playsInline = true;
    await waitForEvent(video, "loadedmetadata");
    const { videoWidth: width, videoHeight: height, duration } = video;
    if (
      !Number.isFinite(width) ||
      !Number.isFinite(height) ||
      !Number.isFinite(duration) ||
      width <= 0 ||
      height <= 0 ||
      duration <= 0
    ) {
      return null;
    }
    return { width, height, duration };
  } catch (error) {
    console.error("[VideoMetadata] Error loading video metadata", error);
    throw new Error("Failed to load video metadata", { cause: error });
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function inspectAudioTracks(file: File): Promise<AudioInspection> {
  const { ALL_FORMATS, BlobSource, Input } = await import("mediabunny");
  const capabilityInput = new Input({
    formats: ALL_FORMATS,
    source: new BlobSource(file)
  });

  try {
    if (!(await capabilityInput.canRead())) {
      return { ok: false, reason: "unsupported" };
    }
    const audioTracks = await capabilityInput.getAudioTracks();
    const hasAudio = audioTracks.length > 0;
    if (hasAudio) {
      const numberOfChannels = await audioTracks[0].getNumberOfChannels();
      return { ok: true, hasAudio, numberOfChannels };
    }
    return { ok: true, hasAudio };
  } catch (error) {
    console.error("[VideoCompress] Error inspecting video tracks", error);
    return { ok: false, reason: "metadata" };
  } finally {
    capabilityInput.dispose();
  }
}
