"use client";
import type { FC, KeyboardEvent } from "react";
import { useCallback, useEffect, useRef } from "react";
import { useVideoFullscreen } from "../hooks/use-video-fullscreen";
import { useVideoPlayback } from "../hooks/use-video-playback";
import { VideoControls } from "./video-controls";
import type { InlineVideoPlayerProps } from "@/types/types-media";

export const InlineVideoPlayer: FC<InlineVideoPlayerProps> = ({
  source,
  poster,
  className,
  autoPlay,
  muted,
  loop,
  forceCompactControls
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const focusPlayer = useCallback(() => {
    containerRef.current?.focus();
  }, []);

  const {
    isPlaying,
    isMuted,
    updateStateFromVideo,
    handleTogglePlay,
    handleToggleMute,
    handleProgressChange,
    handleProgressPointerDown,
    handleProgressPointerUp,
    handleVolumeChange,
    handleSeekBackward,
    progressValue,
    volumeValue,
    timeLabel
  } = useVideoPlayback({ videoRef, autoPlay, muted, loop, source });

  const { isFullscreen, handleToggleFullscreen } = useVideoFullscreen({
    videoRef,
    containerRef,
    focusPlayer
  });

  const baseContainerClasses = isFullscreen
    ? "group relative flex h-full w-full items-center justify-center"
    : "group relative overflow-hidden rounded-lg";
  const containerClasses =
    !isFullscreen && className
      ? `${baseContainerClasses} ${className}`
      : baseContainerClasses;

  const videoWrapperClass = "relative h-full w-full";

  const shouldForceCompact = Boolean(forceCompactControls) && !isFullscreen;
  const videoLabel = poster
    ? "Inline video player with poster image"
    : "Inline video player";

  const handlePlayerKeyDown = useCallback(
    (event: KeyboardEvent<HTMLDivElement>) => {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) {
        return;
      }

      const target = event.target;
      if (
        target instanceof Element &&
        target.closest("button, input, textarea, select")
      ) {
        return;
      }

      const actions: Record<string, () => void> = {
        " ": handleTogglePlay,
        m: handleToggleMute,
        r: handleSeekBackward
      };

      const action = actions[event.key.toLowerCase()];
      if (action) {
        event.preventDefault();
        action();
      }
    },
    [handleToggleMute, handleTogglePlay, handleSeekBackward]
  );

  return (
    <div
      ref={containerRef}
      role="group"
      aria-label={videoLabel}
      tabIndex={0}
      className={containerClasses}
      onKeyDown={handlePlayerKeyDown}
      onPointerDown={focusPlayer}
    >
      <div className={videoWrapperClass}>
        <video
          ref={videoRef}
          src={source}
          poster={poster}
          loop={loop}
          playsInline
          className="h-full w-full object-contain"
          onClick={handleTogglePlay}
        />
      </div>
      <VideoControls
        shouldForceCompact={shouldForceCompact}
        focusPlayer={focusPlayer}
        isPlaying={isPlaying}
        isMuted={isMuted}
        isFullscreen={isFullscreen}
        volumeValue={volumeValue}
        timeLabel={timeLabel}
        progressValue={progressValue}
        handleTogglePlay={handleTogglePlay}
        handleToggleMute={handleToggleMute}
        handleToggleFullscreen={handleToggleFullscreen}
        handleSeekBackward={handleSeekBackward}
        handleVolumeChange={handleVolumeChange}
        handleProgressChange={handleProgressChange}
        handleProgressPointerDown={handleProgressPointerDown}
        handleProgressPointerUp={handleProgressPointerUp}
      />
    </div>
  );
};
