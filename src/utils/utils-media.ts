import { KAKIOKI_CONFIG } from "@/config/kakioki-config";

const IMAGE_PROCESSING_CONFIG = KAKIOKI_CONFIG.imageProcessing;
const FILE_SIZE_FORMATTING_CONFIG = KAKIOKI_CONFIG.fileSizeFormatting;

export const DEFAULT_MAX_BYTES = IMAGE_PROCESSING_CONFIG.maxFileSize;
export const MIN_ACCEPTED_BYTES = IMAGE_PROCESSING_CONFIG.minAcceptedBytes;
export const MAX_DIMENSION = IMAGE_PROCESSING_CONFIG.maxDimension;

export function clampQuality(q: number): number {
  if (!Number.isFinite(q)) return 80;
  return Math.max(1, Math.min(100, Math.round(q)));
}

export function formatToMime(format: string | undefined): string {
  return (
    IMAGE_PROCESSING_CONFIG.formatToMime[(format || "").toLowerCase()] ||
    "application/octet-stream"
  );
}

export function formatFileSize(bytes: number): string {
  if (bytes === 0) return "0 Bytes";
  const k = FILE_SIZE_FORMATTING_CONFIG.base;
  const sizes = FILE_SIZE_FORMATTING_CONFIG.units;
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
}

export function isValidImageType(mimeType: string): boolean {
  return (IMAGE_PROCESSING_CONFIG.allowedTypes as readonly string[]).includes(
    mimeType.toLowerCase()
  );
}

export function getImageExtension(mimeType: string): string {
  return (
    IMAGE_PROCESSING_CONFIG.mimeToExtension[mimeType.toLowerCase()] || "jpg"
  );
}
