"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";

const formatTime = (seconds: number): string => {
  if (!Number.isFinite(seconds) || seconds < 0) {
    return "0:00";
  }
  const wholeSeconds = Math.floor(seconds);
  const minutes = Math.floor(wholeSeconds / 60);
  const remainder = wholeSeconds % 60;
  const padded = remainder < 10 ? `0${remainder}` : `${remainder}`;
  return `${minutes}:${padded}`;
};

export function useVideoPlayback({
  videoRef,
  autoPlay,
  muted,
  loop,
  source
}: {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  autoPlay?: boolean;
  muted?: boolean;
  loop?: boolean;
  source: string;
}) {
  const [isPlaying, setIsPlaying] = useState(Boolean(autoPlay));
  const [isMuted, setIsMuted] = useState(Boolean(muted));
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [volume, setVolume] = useState(1);

  const updateStateFromVideo = useCallback(() => {
    const element = videoRef.current;
    if (!element) {
      return;
    }
    setIsPlaying(!element.paused);
    setIsMuted(element.muted);
    setVolume(element.volume);
    setDuration(element.duration || 0);
    setCurrentTime(element.currentTime || 0);
  }, [videoRef]);

  useEffect(() => {
    const element = videoRef.current;
    if (!element) {
      return undefined;
    }
    const handleLoadedMetadata = () => {
      setDuration(element.duration || 0);
      setCurrentTime(element.currentTime || 0);
    };
    const handleTimeUpdate = () => {
      setCurrentTime(element.currentTime || 0);
    };
    const handleVolumeChange = () => {
      setVolume(element.volume);
      setIsMuted(element.muted);
    };
    const handlePlay = () => setIsPlaying(true);
    const handlePause = () => setIsPlaying(false);
    const handleEnded = () => {
      setIsPlaying(false);
      if (!loop) {
        element.currentTime = element.duration;
      }
    };
    element.addEventListener("loadedmetadata", handleLoadedMetadata, {
      passive: true
    });
    element.addEventListener("timeupdate", handleTimeUpdate, {
      passive: true
    });
    element.addEventListener("volumechange", handleVolumeChange, {
      passive: true
    });
    element.addEventListener("play", handlePlay, {
      passive: true
    });
    element.addEventListener("pause", handlePause, {
      passive: true
    });
    element.addEventListener("ended", handleEnded, {
      passive: true
    });
    return () => {
      element.removeEventListener("loadedmetadata", handleLoadedMetadata);
      element.removeEventListener("timeupdate", handleTimeUpdate);
      element.removeEventListener("volumechange", handleVolumeChange);
      element.removeEventListener("play", handlePlay);
      element.removeEventListener("pause", handlePause);
      element.removeEventListener("ended", handleEnded);
    };
  }, [loop, videoRef]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) {
      return;
    }
    if (autoPlay) {
      void video.play().catch(() => {});
    }
  }, [autoPlay, source, videoRef]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) {
      return;
    }
    video.muted = Boolean(muted);
    setIsMuted(video.muted);
  }, [muted, videoRef]);

  const handleTogglePlay = useCallback(() => {
    const element = videoRef.current;
    if (!element) {
      return;
    }
    if (element.paused) {
      void element.play().catch(() => {});
    } else {
      element.pause();
    }
  }, [videoRef]);

  const handleToggleMute = useCallback(() => {
    const element = videoRef.current;
    if (!element) {
      return;
    }
    element.muted = !element.muted;
    setIsMuted(element.muted);
    if (!element.muted && element.volume === 0) {
      element.volume = 0.5;
      setVolume(0.5);
    }
  }, [videoRef]);

  const handleProgressChange = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const element = videoRef.current;
      if (!element) {
        return;
      }
      const value = Number(event.target.value);
      const nextTime = (value / 100) * (element.duration || 0);
      element.currentTime = nextTime;
      setCurrentTime(nextTime);
    },
    [videoRef]
  );

  const handleProgressPointerDown = useCallback(() => {
    const element = videoRef.current;
    if (!element) {
      return;
    }
    element.pause();
  }, [videoRef]);

  const handleProgressPointerUp = useCallback(() => {
    const element = videoRef.current;
    if (!element) {
      return;
    }
    if (!element.paused) {
      return;
    }
    if (isPlaying) {
      void element.play().catch(() => {});
    }
  }, [isPlaying, videoRef]);

  const handleVolumeChange = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const element = videoRef.current;
      if (!element) {
        return;
      }
      const value = Number(event.target.value) / 100;
      element.volume = value;
      element.muted = value === 0;
      setVolume(value);
      setIsMuted(element.muted);
    },
    [videoRef]
  );

  const handleSeekBackward = useCallback(() => {
    const element = videoRef.current;
    if (!element) {
      return;
    }
    element.currentTime = Math.max(element.currentTime - 10, 0);
  }, [videoRef]);

  const progressValue = useMemo(() => {
    if (!duration) {
      return 0;
    }
    return Math.min(100, Math.max(0, (currentTime / duration) * 100));
  }, [currentTime, duration]);

  const volumeValue = useMemo(() => Math.round(volume * 100), [volume]);
  const timeLabel = useMemo(
    () => `${formatTime(currentTime)} / ${formatTime(duration)}`,
    [currentTime, duration]
  );

  return {
    isPlaying,
    isMuted,
    duration,
    currentTime,
    volume,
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
  };
}
