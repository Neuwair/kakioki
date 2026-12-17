import {
  KAKIOKI_CONFIG,
  getMediaUploadMaxBytes
} from "@/config/kakioki-config";
import { createMediaPreviews } from "@/modules/media/utils/helper-media-preview";
import type {
  MediaPreview,
  ProcessedMedia,
  UploadResult,
  UploadedMediaItem
} from "@/types/types-media";

const MEDIA_PREVIEW_CONFIG = KAKIOKI_CONFIG.mediaPreview;
const SKIPPED_MEDIA_INCREMENT = MEDIA_PREVIEW_CONFIG.skippedCountIncrement;
const MAX_MEDIA_ATTACHMENTS = MEDIA_PREVIEW_CONFIG.maxAttachments;

async function processMediaPreviews(
  mediaPreviews: MediaPreview[],
  maxBytes?: number
): Promise<{ processed: ProcessedMedia[]; skipped: number }> {
  const processed: ProcessedMedia[] = [];
  let skipped = 0;

  for (const preview of mediaPreviews) {
    let fileToUpload = preview.file;
    const maxBytesForType = maxBytes ?? getMediaUploadMaxBytes(preview.type);

    if (preview.type === "image" && fileToUpload.size >= maxBytesForType) {
      const { resizeWithWorkerFallback } =
        await import("@/modules/media/services/sharp-resize");

      fileToUpload = await resizeWithWorkerFallback(
        fileToUpload,
        maxBytesForType,
        {
          maxWidth: MEDIA_PREVIEW_CONFIG.maxWidth,
          maxHeight: MEDIA_PREVIEW_CONFIG.maxHeight,
          quality: MEDIA_PREVIEW_CONFIG.quality
        }
      );
    }

    if (fileToUpload.size > maxBytesForType) {
      skipped += SKIPPED_MEDIA_INCREMENT;
      continue;
    }

    processed.push({ file: fileToUpload, type: preview.type });
  }

  return { processed, skipped };
}

async function uploadProcessedMedia(
  processed: ProcessedMedia[]
): Promise<UploadedMediaItem[]> {
  const mediaItems: UploadedMediaItem[] = [];

  for (const p of processed) {
    const formData = new FormData();
    formData.append("file", p.file);
    formData.append("mediaType", p.type);

    const result = (await uploadFile(formData)) as UploadResult;

    if (result && result.file && (result.file.url || result.file.data)) {
      const fileObj = result.file;

      mediaItems.push({
        url: fileObj.url || fileObj.data || "",
        type: (fileObj.type as "image" | "video" | "file") || p.type,
        size: fileObj.size,
        encrypted: false,
        format: fileObj.format,
        width: (fileObj as { width?: number }).width,
        height: (fileObj as { height?: number }).height,
        thumbnail: (fileObj as { thumbnail?: string | null }).thumbnail ?? null,
        name: (fileObj as { name?: string }).name
      });
    } else {
      mediaItems.push({
        url: result?.data || "",
        type: p.type,
        thumbnail: null
      });
    }
  }

  return mediaItems;
}

async function uploadFile(formData: FormData): Promise<UploadResult> {
  const response = await fetch("/api/media", {
    method: "POST",
    body: formData
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Upload failed: ${response.statusText} ${errorText}`);
  }

  const result = await response.json();
  return result;
}

async function prepareUploadAndSendMedia(
  mediaPreviews: MediaPreview[],
  maxBytes?: number
): Promise<{ uploaded: UploadedMediaItem[]; failedCount: number }> {
  if (!mediaPreviews || mediaPreviews.length === 0) {
    return { uploaded: [], failedCount: 0 };
  }

  const { processed, skipped } = await processMediaPreviews(
    mediaPreviews,
    maxBytes
  );

  if (processed.length === 0) {
    return { uploaded: [], failedCount: skipped };
  }

  const uploaded = await uploadProcessedMedia(processed);

  const successful = uploaded.filter((m) => !!m.url);
  const failedCount = skipped + (uploaded.length - successful.length);

  return { uploaded: successful, failedCount };
}

export async function processMediaForMessage(
  mediaPreviews: MediaPreview[]
): Promise<UploadedMediaItem[]> {
  if (mediaPreviews.length === 0) return [];

  try {
    const { processed, skipped } = await processMediaPreviews(mediaPreviews);

    if (skipped > 0) {
      console.warn(
        "Media files were skipped because they exceeded the size limit"
      );
    }

    if (processed.length === 0) return [];

    return await uploadProcessedMedia(processed);
  } catch (error) {
    console.error("Error processing media:", error);
    throw error;
  }
}

export const handleMediaSelectInput = async (
  event: React.ChangeEvent<HTMLInputElement>,
  mediaPreviews: MediaPreview[],
  setMediaPreviews: React.Dispatch<React.SetStateAction<MediaPreview[]>>
) => {
  const files = Array.from(event.target.files || []);
  if (files.length === 0) return;

  if (mediaPreviews.length + files.length > MAX_MEDIA_ATTACHMENTS) {
    return;
  }

  try {
    const processedPreviews = await createMediaPreviews(files, "skip");

    setMediaPreviews((prev) => [...prev, ...processedPreviews]);
  } catch (error) {
    console.error("Error creating preview:", error);
    alert("Error creating preview");
  }
};

const handleMediaSelectFiles = async (
  files: FileList | null,
  currentPreviews: MediaPreview[],
  onPreviewsChange: (previews: MediaPreview[]) => void,
  inputRef: React.RefObject<HTMLInputElement>
) => {
  const fileArray = Array.from(files || []);
  if (fileArray.length === 0) return;

  if (currentPreviews.length + fileArray.length > MAX_MEDIA_ATTACHMENTS) {
    return;
  }

  try {
    const validPreviews = await createMediaPreviews(fileArray, "throw");

    if (validPreviews.length === 0) {
      return;
    }
    onPreviewsChange([...currentPreviews, ...validPreviews]);

    if (inputRef.current) {
      inputRef.current.value = "";
    }
  } catch (error) {
    console.error("Error creating preview:", error);
    alert("Error creating preview");
  }
};

export const removeMediaPreview = (
  index: number,
  previews: MediaPreview[],
  onPreviewsChange: (previews: MediaPreview[]) => void
) => {
  const newPreviews = [...previews];
  URL.revokeObjectURL(newPreviews[index].previewUrl);
  newPreviews.splice(index, 1);
  onPreviewsChange(newPreviews);
};

const handleSendWithMedia = async (
  previews: MediaPreview[],
  messageInput: string,
  onMessageSend: (content: string, media: UploadedMediaItem[]) => void,
  onPreviewsChange: (previews: MediaPreview[]) => void
) => {
  if (previews.length === 0) return;

  try {
    const { processed, skipped } = await processMediaPreviews(previews);

    if (processed.length === 0) {
      if (skipped > 0) {
        alert(
          "Media files were skipped because they exceeded their size limits"
        );
      }
      return;
    }

    if (skipped > 0) {
      alert(
        "Some media files were skipped because they exceeded their size limits"
      );
    }

    const uploadedMedia = await uploadProcessedMedia(processed);

    onMessageSend(messageInput.trim(), uploadedMedia);

    previews.forEach((preview) => {
      URL.revokeObjectURL(preview.previewUrl);
    });

    onPreviewsChange([]);
  } catch (error) {
    console.error("Error uploading media:", error);
    alert("Error uploading media file");
  }
};
