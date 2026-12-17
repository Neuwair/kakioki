"use client";

import type { SyntheticEvent } from "react";
import { useCallback, useRef, useState } from "react";
import type { Crop, PixelCrop } from "react-image-crop";
import { canvasPreview } from "./image-processing";

export function UseImageCropperLogic() {
  const imgRef = useRef<HTMLImageElement | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [crop, setCrop] = useState<Crop | undefined>(undefined);
  const [completedCrop, setCompletedCrop] = useState<PixelCrop | undefined>(
    undefined
  );
  const [scale, setScale] = useState(1.0);
  const initialCropRef = useRef<Crop | undefined>(undefined);
  const MAX_PERCENT = 100;

  function onImageLoad(e: SyntheticEvent<HTMLImageElement>) {
    const imgEl = e.currentTarget;
    const imgW = imgEl.naturalWidth || imgEl.width || 1;
    const imgH = imgEl.naturalHeight || imgEl.height || 1;

    const initialWidthPercent = 90;

    const requestedWidthPx = (initialWidthPercent / 100) * imgW;
    const maxPx = Math.min(imgW, imgH) * (MAX_PERCENT / 100);
    const initialPx = Math.min(requestedWidthPx, maxPx);

    const initialWidthPercentFinal = (initialPx / imgW) * 100;
    const initialHeightPercentFinal = (initialPx / imgH) * 100;

    const initialCrop: Crop = {
      unit: "%",
      width: initialWidthPercentFinal,
      height: initialHeightPercentFinal,
      x: Math.max(0, (100 - initialWidthPercentFinal) / 2),
      y: Math.max(0, (100 - initialHeightPercentFinal) / 2)
    } as Crop;

    initialCropRef.current = initialCrop;
    try {
      setCrop(initialCrop);
    } catch {}
  }

  const onImageClick = useCallback(() => {
    if (initialCropRef.current && !crop) {
      setCrop(initialCropRef.current);
    }
  }, [crop]);

  const clampPercentCrop = useCallback(
    (p: Crop) => {
      const img = imgRef.current;
      const imgW = img?.naturalWidth || 1;
      const imgH = img?.naturalHeight || 1;

      const wPercent = typeof p.width === "number" ? p.width : 100;
      const hPercent = typeof p.height === "number" ? p.height : 100;

      const reqWpx = (wPercent / 100) * imgW;
      const reqHpx = (hPercent / 100) * imgH;

      const maxPx = Math.min(imgW, imgH) * (MAX_PERCENT / 100);

      const newPx = Math.min(reqWpx, reqHpx, maxPx);

      const newWPercent = (newPx / imgW) * 100;
      const newHPercent = (newPx / imgH) * 100;

      let x = typeof p.x === "number" ? p.x : 0;
      let y = typeof p.y === "number" ? p.y : 0;

      x = Math.max(0, Math.min(x, 100 - newWPercent));
      y = Math.max(0, Math.min(y, 100 - newHPercent));

      return {
        ...p,
        width: newWPercent,
        height: newHPercent,
        x,
        y,
        unit: "%"
      } as Crop;
    },
    [imgRef]
  );

  const onCropChange = useCallback(
    (cropArg: Crop | undefined, percentCropArg?: Crop) => {
      const percentCrop = percentCropArg || cropArg;
      if (!percentCrop) return;
      const clamped = clampPercentCrop(percentCrop);
      setCrop(clamped);
    },
    [clampPercentCrop]
  );

  return {
    imgRef,
    previewCanvasRef,
    crop,
    setCrop,
    completedCrop,
    setCompletedCrop,
    scale,
    setScale,
    onCropChange,
    onImageClick,
    onImageLoad,
    canvasPreview
  } as const;
}
