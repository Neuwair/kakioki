import {
  KAKIOKI_CONFIG,
  getMediaUploadMaxBytes
} from "@/config/kakioki-config";
import { resizeWithWorkerFallback } from "@/modules/media/services/sharp-resize";
import {
  compressVideoFile,
  isVideoFile
} from "@/modules/media/services/video-compress";
import {
  getLimitExceededMessage,
  type MediaPreview
} from "@/types/types-media";

const MEDIA_PREVIEW_CONFIG = KAKIOKI_CONFIG.mediaPreview;

const MEDIA_PREVIEW_DIMENSIONS = {
  maxWidth: MEDIA_PREVIEW_CONFIG.maxWidth,
  maxHeight: MEDIA_PREVIEW_CONFIG.maxHeight
};

const MEDIA_PREVIEW_IMAGE_OPTIONS = {
  ...MEDIA_PREVIEW_DIMENSIONS,
  quality: MEDIA_PREVIEW_CONFIG.quality
};

const DOCUMENT_MIME_TYPES = new Set(KAKIOKI_CONFIG.upload.documentMimeTypes);

const isDocumentType = (mimeType: string): boolean => {
  return DOCUMENT_MIME_TYPES.has(mimeType) || mimeType.startsWith("text/");
};

export async function createMediaPreviews(
  files: File[],
  unsupportedBehavior: "skip" | "throw"
): Promise<MediaPreview[]> {
  const previews: MediaPreview[] = [];

  for (const file of files) {
    const isImage = file.type.startsWith("image/");
    const isVideo = isVideoFile(file);
    const isDocument = isDocumentType(file.type);

    if (!isImage && !isVideo && !isDocument) {
      if (unsupportedBehavior === "skip") {
        console.warn("Skipping unsupported file type:", file.type);
        continue;
      }

      throw new Error("Only images, videos, and documents are allowed");
    }

    const type = isImage
      ? ("image" as const)
      : isVideo
        ? ("video" as const)
        : ("file" as const);

    const maxBytesForType = getMediaUploadMaxBytes(type);

    let finalFile: File = file;

    if (type === "image") {
      try {
        finalFile = await resizeWithWorkerFallback(
          file,
          maxBytesForType,
          MEDIA_PREVIEW_IMAGE_OPTIONS
        );
      } catch (err) {
        console.warn(
          "Worker resize failed, falling back to original file",
          err
        );
        finalFile = file;
      }
    } else if (type === "video") {
      try {
        const compressed = await compressVideoFile(file, {
          maxBytes: maxBytesForType,
          ...MEDIA_PREVIEW_DIMENSIONS
        });

        if (!compressed.success) {
          alert(compressed.error);
          continue;
        }

        finalFile = compressed.file;
      } catch (err) {
        console.warn("Video compression failed", err);
        alert("The video could not be converted for upload");
        continue;
      }
    }

    if (finalFile.size > maxBytesForType) {
      alert(getLimitExceededMessage(type, " even after processing"));
      continue;
    }

    const previewUrl = URL.createObjectURL(finalFile);

    previews.push({
      file: finalFile,
      previewUrl,
      type
    });
  }

  return previews;
}
