import { KAKIOKI_CONFIG } from "@/config/kakioki-config";
import type { Pending, ResizeOptions } from "@/types/types-media";

const { workerCode } = KAKIOKI_CONFIG.sharpResize;

let worker: Worker | null = null;
const pending = new Map<number, Pending>();
let idCounter = 1;
const IMAGE_RESIZE_CONFIG = KAKIOKI_CONFIG.imageResize;

function ensureWorker() {
  if (
    !worker &&
    typeof window !== "undefined" &&
    typeof Worker !== "undefined"
  ) {
    const blob = new Blob([workerCode], { type: "application/javascript" });
    const url = URL.createObjectURL(blob);
    worker = new Worker(url);
    worker.addEventListener("message", (e) => {
      const { id, success, buffer, mime, error } = e.data;
      const p = pending.get(id);
      if (!p) return;
      pending.delete(id);
      if (success) {
        const blob = new Blob([buffer], { type: mime });
        const ext = mime.split("/")[1] || "webp";
        const file = new File([blob], `resized.${ext}`, { type: mime });
        p.resolve(file);
      } else {
        p.reject(new Error(error || "Worker error"));
      }
    });
  }
}

async function resizeImageInWorker(
  file: File,
  opts: ResizeOptions = {}
): Promise<File> {
  if (file.type === "image/gif" || typeof window === "undefined") return file;
  ensureWorker();
  if (!worker) {
    return file;
  }

  const id = idCounter++;
  const {
    maxWidth = IMAGE_RESIZE_CONFIG.default.maxWidth,
    maxHeight = IMAGE_RESIZE_CONFIG.default.maxHeight,
    quality = IMAGE_RESIZE_CONFIG.default.quality
  } = opts;

  const arrayBuffer = await file.arrayBuffer();

  return new Promise<File>((resolve, reject) => {
    pending.set(id, { resolve, reject });
    try {
      worker!.postMessage(
        {
          id,
          fileBuffer: arrayBuffer,
          type: file.type,
          maxWidth,
          maxHeight,
          quality
        },
        [arrayBuffer]
      );
    } catch {
      worker!.postMessage({
        id,
        fileBuffer: arrayBuffer,
        type: file.type,
        maxWidth,
        maxHeight,
        quality
      });
    }
  });
}

async function mainThreadResize(
  file: File,
  opts: ResizeOptions = {}
): Promise<File> {
  if (file.type === "image/gif" || typeof window === "undefined") return file;
  const {
    maxWidth = IMAGE_RESIZE_CONFIG.default.maxWidth,
    maxHeight = IMAGE_RESIZE_CONFIG.default.maxHeight,
    quality = IMAGE_RESIZE_CONFIG.default.quality
  } = opts;

  try {
    const imageBitmap = await createImageBitmap(file);
    const ratio = Math.min(
      maxWidth / imageBitmap.width,
      maxHeight / imageBitmap.height
    );
    const tw = Math.max(1, Math.round(imageBitmap.width * ratio));
    const th = Math.max(1, Math.round(imageBitmap.height * ratio));
    const canvas = document.createElement("canvas");
    canvas.width = tw;
    canvas.height = th;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.drawImage(imageBitmap, 0, 0, tw, th);
      const blob = await new Promise<Blob | null>((res) =>
        canvas.toBlob(res, "image/webp", quality)
      );
      if (blob) {
        const outFile = new File(
          [blob],
          file.name.replace(/\.[^/.]+$/, ".webp"),
          { type: blob.type }
        );
        imageBitmap.close();
        return outFile;
      }
    }
    imageBitmap.close();
    return file;
  } catch (err) {
    console.warn("mainThreadResize failed, returning original file", err);
    return file;
  }
}

export async function resizeWithWorkerFallback(
  file: File,
  maxBytes: number,
  opts: ResizeOptions = {}
): Promise<File> {
  try {
    const resized = await resizeImageInWorker(file, opts);
    if (resized.size <= maxBytes) return resized;
    const smaller = await resizeImageInWorker(file, {
      maxWidth: IMAGE_RESIZE_CONFIG.fallback.maxWidth,
      maxHeight: IMAGE_RESIZE_CONFIG.fallback.maxHeight,
      quality: IMAGE_RESIZE_CONFIG.fallback.quality
    });
    if (smaller.size <= maxBytes) return smaller;
    return smaller;
  } catch {
    return await mainThreadResize(file, opts);
  }
}
