/* eslint-disable @next/next/no-img-element */
"use client";

import {
  handleBouncePressKeyDown,
  handleBouncePressPointerDown
} from "@/lib/client/ui/bounce-press";
import { UseImageCropperLogic } from "@/modules/media/hooks/use-image-cropper";
import React from "react";
import ReactCrop from "react-image-crop";
import "react-image-crop/dist/ReactCrop.css";

export const ImageCropper: React.FC<{
  imageSrc: string;
  onCropComplete: (croppedImageBlob: Blob) => void;
  onCancel: () => void;
}> = ({ imageSrc, onCropComplete, onCancel }) => {
  const {
    imgRef,
    previewCanvasRef,
    crop,
    completedCrop,
    setCompletedCrop,
    scale,
    setScale,
    onCropChange,
    onImageClick,
    onImageLoad,
    canvasPreview
  } = UseImageCropperLogic();

  async function handleCropComplete() {
    const imgEl = imgRef.current;

    if (
      completedCrop?.width &&
      completedCrop?.height &&
      imgEl &&
      previewCanvasRef.current
    ) {
      await canvasPreview(
        imgEl,
        previewCanvasRef.current,
        completedCrop,
        scale
      );

      previewCanvasRef.current.toBlob(
        (blob) => {
          if (blob) {
            onCropComplete(blob);
          }
        },
        "image/jpeg",
        0.9
      );
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="avatar-cropper-title"
      aria-describedby="avatar-cropper-description"
      className="glass box-interface"
    >
      <div className="flex flex-col gap-4 py-4 text-center">
        <div
          className="overflow-hidden"
          style={{ maxWidth: 384, maxHeight: 384 }}
        >
          <ReactCrop
            crop={crop}
            onChange={onCropChange}
            onComplete={(c) => setCompletedCrop(c)}
            aspect={1}
            minWidth={50}
            minHeight={50}
            keepSelection
            disabled={!crop}
            maxWidth={384}
            maxHeight={384}
          >
            <img
              ref={imgRef}
              src={imageSrc}
              alt="Crop source"
              onLoad={(e) => onImageLoad(e)}
              onClick={onImageClick}
              style={{
                maxWidth: "384px",
                maxHeight: "384px",
                width: "100%",
                height: "auto",
                objectFit: "contain",
                display: "block",
                transform: `scale(${scale})`,
                transformOrigin: crop
                  ? `${crop.x + (crop.width ?? 0) / 2}% ${crop.y + (crop.height ?? 0) / 2}%`
                  : "center center"
              }}
            />
          </ReactCrop>
        </div>

        <div className="py-4">
          <div className="font-sub-title flex items-center gap-2 text-sm">
            <input
              type="range"
              id="scale-range"
              name="scale"
              value={scale}
              min={1}
              max={3}
              step={0.1}
              onChange={(e) => setScale(Number(e.target.value))}
              aria-valuemin={1}
              aria-valuemax={3}
              aria-valuenow={scale}
              aria-valuetext={`${scale.toFixed(1)} times`}
              autoComplete="off"
              className="slider slider-scale"
            />
          </div>
        </div>

        <canvas
          ref={previewCanvasRef}
          aria-hidden="true"
          style={{ display: "none" }}
        />
      </div>

      <div className="flex flex-col gap-2">
        <button
          type="button"
          className="btn-accept btn"
          onClick={handleCropComplete}
          onPointerDown={handleBouncePressPointerDown}
          onKeyDown={handleBouncePressKeyDown}
          disabled={!completedCrop}
        >
          Upload
        </button>
        <button
          type="button"
          className="btn-cancel btn"
          onClick={onCancel}
          onPointerDown={handleBouncePressPointerDown}
          onKeyDown={handleBouncePressKeyDown}
        >
          Cancel
        </button>
      </div>
    </div>
  );
};
