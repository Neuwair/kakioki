"use client";

import type { IconDefinition } from "@fortawesome/fontawesome-svg-core";
import {
  faCompress,
  faExpand,
  faPause,
  faPlay,
  faRotateLeft,
  faVolumeHigh,
  faVolumeXmark
} from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import type { ChangeEvent } from "react";
import type {
  ControlButtonProps,
  VideoControlsProps
} from "@/types/types-media";

function ControlButton({ size, ariaLabel, icon, onClick }: ControlButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={ariaLabel}
      className={`flex ${size} shrink-0 items-center justify-center rounded-full bg-white/20 text-xs transition hover:bg-white/30 sm:text-sm`}
    >
      <FontAwesomeIcon aria-hidden="true" icon={icon} />
    </button>
  );
}

export function VideoControls({
  shouldForceCompact,
  focusPlayer,
  isPlaying,
  isMuted,
  isFullscreen,
  volumeValue,
  timeLabel,
  progressValue,
  handleTogglePlay,
  handleToggleMute,
  handleToggleFullscreen,
  handleSeekBackward,
  handleVolumeChange,
  handleProgressChange,
  handleProgressPointerDown,
  handleProgressPointerUp
}: VideoControlsProps) {
  return (
    <>
      <div className="pointer-events-none absolute inset-0 sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col items-center gap-2.5 p-1 text-neutral-50 opacity-100 transition-opacity duration-200 sm:p-3 sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100">
        <div className="pointer-events-auto flex w-full flex-col items-center gap-2.5 rounded-lg bg-white/20 p-2 backdrop-blur-xs">
          {shouldForceCompact ? (
            <div className="flex items-center gap-2.5">
              <ControlButton
                size="size-10"
                onClick={() => {
                  focusPlayer();
                  handleTogglePlay();
                }}
                ariaLabel={isPlaying ? "Pause" : "Play"}
                icon={isPlaying ? faPause : faPlay}
              />
              <ControlButton
                size="size-10"
                onClick={() => {
                  handleToggleFullscreen();
                  focusPlayer();
                }}
                ariaLabel={
                  isFullscreen ? "Exit fullscreen" : "Enter fullscreen"
                }
                icon={isFullscreen ? faCompress : faExpand}
              />
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2.5 rounded-lg px-2 py-1">
                <ControlButton
                  size="size-8"
                  onClick={() => {
                    focusPlayer();
                    handleTogglePlay();
                  }}
                  ariaLabel={isPlaying ? "Pause" : "Play"}
                  icon={isPlaying ? faPause : faPlay}
                />
                <ControlButton
                  size="size-8"
                  onClick={() => {
                    handleSeekBackward();
                    focusPlayer();
                  }}
                  ariaLabel="Rewind 10 seconds"
                  icon={faRotateLeft}
                />
                <ControlButton
                  size="size-8"
                  onClick={() => {
                    handleToggleMute();
                    focusPlayer();
                  }}
                  ariaLabel={isMuted || volumeValue === 0 ? "Unmute" : "Mute"}
                  icon={
                    isMuted || volumeValue === 0 ? faVolumeXmark : faVolumeHigh
                  }
                />
                <div className="flex flex-1 items-center gap-2.5">
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={volumeValue}
                    onChange={handleVolumeChange}
                    aria-label="Volume"
                    aria-valuetext={`${volumeValue} percent`}
                    className="h-1 w-full max-w-50 cursor-pointer appearance-none rounded-full bg-white/20 p-1"
                  />
                  <span className="text-[0.65rem] font-medium whitespace-nowrap text-neutral-50 sm:text-xs">
                    {timeLabel}
                  </span>
                </div>
                <ControlButton
                  size="size-8"
                  onClick={() => {
                    handleToggleFullscreen();
                    focusPlayer();
                  }}
                  ariaLabel={
                    isFullscreen ? "Exit fullscreen" : "Enter fullscreen"
                  }
                  icon={isFullscreen ? faCompress : faExpand}
                />
              </div>
            </>
          )}
          {!shouldForceCompact ? (
            <input
              type="range"
              min={0}
              max={100}
              step={0.5}
              value={progressValue}
              onChange={handleProgressChange}
              onPointerDown={handleProgressPointerDown}
              onPointerUp={handleProgressPointerUp}
              aria-label="Seek"
              aria-valuetext={timeLabel}
              className="pointer-events-auto h-1 w-50 cursor-pointer appearance-none rounded-full bg-transparent p-1 backdrop-blur-xs max-[480px]:hidden"
            />
          ) : null}
        </div>
      </div>
    </>
  );
}
