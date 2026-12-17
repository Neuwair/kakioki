import type { PixelCrop } from "react-image-crop";

const TO_RADIANS = Math.PI / 180;

export async function canvasPreview(
  image: HTMLImageElement,
  canvas: HTMLCanvasElement,
  cropParam: PixelCrop,
  scaleParam = 1,
  rotateParam = 0
): Promise<void> {
  const ctx = canvas.getContext("2d");

  if (!ctx) {
    throw new Error("No 2d context");
  }

  const scaleX = image.naturalWidth / image.width;
  const scaleY = image.naturalHeight / image.height;
  const pixelRatio = window.devicePixelRatio;

  const cropX = cropParam.x * scaleX;
  const cropY = cropParam.y * scaleY;
  const cropW = Math.max(1, cropParam.width * scaleX);
  const cropH = Math.max(1, cropParam.height * scaleY);

  const zoom = Math.max(1, scaleParam);
  const srcW = cropW / zoom;
  const srcH = cropH / zoom;
  const srcCx = cropX + cropW / 2;
  const srcCy = cropY + cropH / 2;
  let srcX = srcCx - srcW / 2;
  let srcY = srcCy - srcH / 2;

  srcX = Math.max(0, Math.min(srcX, image.naturalWidth - srcW));
  srcY = Math.max(0, Math.min(srcY, image.naturalHeight - srcH));

  canvas.width = Math.floor(cropW * pixelRatio);
  canvas.height = Math.floor(cropH * pixelRatio);

  ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  ctx.imageSmoothingQuality = "high";

  if (rotateParam !== 0) {
    const cx = cropW / 2;
    const cy = cropH / 2;
    ctx.translate(cx, cy);
    ctx.rotate(rotateParam * TO_RADIANS);
    ctx.translate(-cx, -cy);
  }

  ctx.drawImage(image, srcX, srcY, srcW, srcH, 0, 0, cropW, cropH);

  if (rotateParam !== 0) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }
}

export const blobToFile = (blob: Blob, fileName: string): File => {
  return new File([blob], fileName, {
    type: blob.type,
    lastModified: Date.now()
  });
};

export const resizeImageBlob = async (
  blob: Blob,
  maxWidth: number = 300,
  maxHeight: number = 300,
  quality: number = 0.9
): Promise<Blob> => {
  return new Promise((resolve, reject) => {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");

    if (!ctx) {
      reject(new Error("Canvas context not available"));
      return;
    }

    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      let { width, height } = img;

      const ratio = Math.min(maxWidth / width, maxHeight / height);

      if (ratio < 1) {
        width *= ratio;
        height *= ratio;
      }

      canvas.width = width;
      canvas.height = height;

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(img, 0, 0, width, height);

      canvas.toBlob(
        (resultBlob) => {
          if (resultBlob) {
            resolve(resultBlob);
          } else {
            reject(new Error("Failed to create blob from canvas"));
          }
        },
        "image/jpeg",
        quality
      );
    };

    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Failed to load image"));
    };
    img.src = url;
  });
};
