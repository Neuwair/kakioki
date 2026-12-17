"use client";

import type {
  FullscreenDocument,
  FullscreenElement,
  FullscreenVideoElement,
  UseVideoFullscreenProps
} from "@/types/types-media";
import { useCallback, useEffect, useState } from "react";

const DOCUMENT_FULLSCREEN_EVENTS = [
  "fullscreenchange",
  "webkitfullscreenchange"
] as const;

const VIDEO_FULLSCREEN_EVENTS = [
  "webkitbeginfullscreen",
  "webkitendfullscreen"
] as const;

function getFullscreenElement(): Element | null {
  return (
    document.fullscreenElement ??
    (document as FullscreenDocument).webkitFullscreenElement ??
    null
  );
}

function getFullscreenAction(
  video: FullscreenVideoElement | null,
  host: FullscreenElement | null
): (() => void) | undefined {
  if (video?.webkitDisplayingFullscreen) {
    return video.webkitExitFullscreen?.bind(video);
  }
  if (getFullscreenElement()) {
    return (
      document.exitFullscreen?.bind(document) ??
      (document as FullscreenDocument).webkitExitFullscreen?.bind(document)
    );
  }
  return (
    host?.requestFullscreen?.bind(host) ??
    host?.webkitRequestFullscreen?.bind(host) ??
    video?.webkitEnterFullscreen?.bind(video)
  );
}

export function useVideoFullscreen({
  videoRef,
  containerRef,
  focusPlayer
}: UseVideoFullscreenProps) {
  const [isFullscreen, setIsFullscreen] = useState(false);

  const handleToggleFullscreen = useCallback(() => {
    const video = videoRef.current as FullscreenVideoElement | null;
    if (!video) {
      return;
    }
    const host = (containerRef.current ??
      video.parentElement) as FullscreenElement | null;

    const action = getFullscreenAction(video, host);
    if (!action) {
      return;
    }

    (async () => action())().catch((e) => {
      console.error("Fullscreen toggle failed:", e);
    });
  }, [containerRef, videoRef]);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;

    const handleFullscreenChange = () => {
      const video = videoRef.current as FullscreenVideoElement | null;
      const nextIsFullscreen = Boolean(
        getFullscreenElement() ?? video?.webkitDisplayingFullscreen
      );
      setIsFullscreen(nextIsFullscreen);
      if (nextIsFullscreen) {
        focusPlayer();
      }
    };

    for (const event of DOCUMENT_FULLSCREEN_EVENTS) {
      document.addEventListener(event, handleFullscreenChange, { signal });
    }
    for (const event of VIDEO_FULLSCREEN_EVENTS) {
      videoRef.current?.addEventListener(event, handleFullscreenChange, {
        signal
      });
    }

    return () => controller.abort();
  }, [focusPlayer, videoRef]);

  return { isFullscreen, handleToggleFullscreen };
}
