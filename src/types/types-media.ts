import { getMediaUploadLimitLabel } from "@/config/kakioki-config";
import type { ImageProps } from "next/image";
import type { VideoCodec, AudioCodec } from "mediabunny";
import type { IconDefinition } from "@fortawesome/fontawesome-svg-core";
import type { LinkPreview as ChatLinkPreview } from "./types-message";
import type { MediaPreview } from "./types-message";
import type { ChangeEvent, RefObject } from "react";
export * from "./types-message";
export * from "./types-user";
export interface SafeImageProps extends Omit<ImageProps, "onError"> {
  fallbackIcon?: boolean;
}

export interface MediaPreviewGridProps {
  mediaPreviews: MediaPreview[];
  onRemovePreview: (index: number) => void;
}

export interface ImageModalProps {
  imageUrl: string;
  imageUrls?: string[];
  onChangeImage?: (imageUrl: string) => void;
  onClose: () => void;
}

export interface LinkPreviewProps {
  preview: ChatLinkPreview;
  className?: string;
}

export interface YouTubePreviewProps {
  preview: ChatLinkPreview;
  className?: string;
}

export interface WebsiteLinkPreviewProps {
  preview: ChatLinkPreview;
  className?: string;
}

export interface SpotifyPreviewProps {
  preview: ChatLinkPreview;
  className?: string;
}

export interface InputLinkPreviewAreaProps {
  linkPreviews: ChatLinkPreview[];
  isLoading: boolean;
  error: string | null;
  onDismissPreview: (preview: ChatLinkPreview) => void;
  className?: string;
}

export interface InputLinkPreviewCardProps {
  preview: ChatLinkPreview;
  onDismissPreview: (preview: ChatLinkPreview) => void;
}

export type ProcessedMedia = { file: File; type: "image" | "video" | "file" };

export type MediaType = "image" | "video" | "file";

export function getLimitExceededMessage(type: MediaType, suffix = ""): string {
  const label = type === "file" ? "File" : type === "image" ? "Image" : "Video";

  return `${label} exceeds the ${getMediaUploadLimitLabel(type)} limit${suffix}`;
}

export interface MediaProcessingOptions {
  maxWidth?: number;
  maxHeight?: number;
  quality?: number;
}

export interface ProcessedMediaResult {
  buffer: Buffer;
  format: string;
  width?: number;
  height?: number;
}

export type ImageFormat = "jpeg" | "png" | "webp";

export interface ImageProcessingOptions {
  maxWidth?: number;
  maxHeight?: number;
  quality?: number;
  format?: ImageFormat;
  fit?: "cover" | "contain" | "fill" | "inside" | "outside";
  withoutEnlargement?: boolean;
  rotate?: boolean;
}

export interface ProcessedImage {
  buffer: Buffer;
  format: ImageFormat | string;
  mime?: string;
  width: number;
  height: number;
  size: number;
  exif?: unknown;
  orientation?: number | undefined;
}

export interface MediaAsset {
  id: number;
  owner_id: number;
  is_public: boolean;
  content_type: string;
  file_name: string | null;
  byte_size: number;
  created_at: string;
}

export interface MediaAssetWithData extends MediaAsset {
  data: Buffer;
}

export type StorageUploadResponse = {
  url?: unknown;
};

export type EncodingCandidate = {
  container: "webm" | "mp4";
  videoCodec: VideoCodec;
  audioCodec?: AudioCodec;
};

export type VideoCompressionOptions = {
  maxWidth?: number;
  maxHeight?: number;
  maxBytes?: number;
  maxAttempts?: number;
  targetBitrate?: number;
  minBitrate?: number;
  audioBitrate?: number;
  fps?: number;
  minWidth?: number;
  minHeight?: number;
};

export type ResolvedCompressionSettings = {
  hardLimitBytes: number;
  preferredBytes: number;
  maxAttempts: number;
  minWidth: number;
  minHeight: number;
  minBitrate: number;
  audioBitrate: number;
  fps: number;
  targetBitrate: number;
  width: number;
  height: number;
};

export type BackoffState = {
  width: number;
  height: number;
  bitrate: number;
};

export type BackoffMinimums = {
  minWidth: number;
  minHeight: number;
  minBitrate: number;
};

export type UploadResult = {
  success: boolean;
  url?: string;
  data?: string;
  error?: string;
  file?: {
    url?: string;
    data?: string;
    type?: string;
    size?: number;
    format?: string;
  };
};

export type UploadedMediaItem = {
  url: string;
  type: "image" | "video" | "file";
  encrypted?: boolean;
  format?: string;
  size?: number;
  width?: number;
  height?: number;
  thumbnail?: string | null;
  name?: string;
};

export interface ResizeOptions {
  maxWidth?: number;
  maxHeight?: number;
  quality?: number;
}

export type Pending = {
  resolve: (file: File) => void;
  reject: (err: unknown) => void;
};

export type VideoMetadata = {
  width: number;
  height: number;
  duration: number;
};

export type AudioInspection =
  | { ok: true; hasAudio: boolean; numberOfChannels?: number }
  | { ok: false; reason: "unsupported" | "metadata" };

export interface FullscreenDocument extends Document {
  webkitExitFullscreen?: () => Promise<void> | void;
  webkitFullscreenElement?: Element | null;
}

export interface FullscreenElement extends HTMLElement {
  webkitRequestFullscreen?: () => Promise<void> | void;
}

export interface FullscreenVideoElement extends HTMLVideoElement {
  webkitEnterFullscreen?: () => void;
  webkitExitFullscreen?: () => void;
  webkitDisplayingFullscreen?: boolean;
}

export interface ControlButtonProps {
  size: "size-8" | "size-10";
  ariaLabel: string;
  icon: IconDefinition;
  onClick: () => void;
}

export interface VideoControlsProps {
  shouldForceCompact: boolean;
  focusPlayer: () => void;
  isPlaying: boolean;
  isMuted: boolean;
  isFullscreen: boolean;
  volumeValue: number;
  timeLabel: string;
  progressValue: number;
  handleTogglePlay: () => void;
  handleToggleMute: () => void;
  handleToggleFullscreen: () => void;
  handleSeekBackward: () => void;
  handleVolumeChange: (event: ChangeEvent<HTMLInputElement>) => void;
  handleProgressChange: (event: ChangeEvent<HTMLInputElement>) => void;
  handleProgressPointerDown: () => void;
  handleProgressPointerUp: () => void;
}

export interface InlineVideoPlayerProps {
  source: string;
  poster?: string;
  className?: string;
  autoPlay?: boolean;
  muted?: boolean;
  loop?: boolean;
  forceCompactControls?: boolean;
}

export interface UseVideoFullscreenProps {
  videoRef: RefObject<HTMLVideoElement | null>;
  containerRef: RefObject<HTMLDivElement | null>;
  focusPlayer: () => void;
}
