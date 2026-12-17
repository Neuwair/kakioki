"use client";

import type {
  ImageModalProps,
  MediaPreviewGridProps,
  SafeImageProps
} from "@/types/types-media";
import { faTimes, faUser } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  handleBouncePressKeyDown,
  handleBouncePressPointerDown
} from "@/lib/client/ui/bounce-press";
import Image from "next/image";
import React, { useState } from "react";

export const SafeImage: React.FC<SafeImageProps> = ({
  fallbackIcon = true,
  alt,
  ...props
}) => {
  const [hasError, setHasError] = useState(false);
  const shouldBypassOptimization =
    typeof props.src === "string" &&
    (props.src.startsWith("data:") ||
      props.src.startsWith("blob:") ||
      props.src.startsWith("/api/media/asset/"));

  if (hasError && fallbackIcon) {
    return (
      <div
        role="img"
        aria-label={alt || "Image unavailable"}
        className="flex h-full w-full items-center justify-center"
      >
        <FontAwesomeIcon
          icon={faUser}
          aria-hidden="true"
          className="text-lg text-neutral-50/70 sm:text-sm"
        />
      </div>
    );
  }

  if (hasError) {
    return (
      <div className="flex h-full w-full items-center justify-center rounded bg-gray-200">
        <span className="text-xs text-gray-500 sm:text-sm lg:text-2xl">
          Image unavailable
        </span>
      </div>
    );
  }

  if (shouldBypassOptimization) {
    return (
      <Image
        {...props}
        alt={alt}
        unoptimized
        onError={() => setHasError(true)}
      />
    );
  }

  return <Image {...props} alt={alt} onError={() => setHasError(true)} />;
};

export const MediaPreviewGrid: React.FC<MediaPreviewGridProps> = ({
  mediaPreviews,
  onRemovePreview
}) => {
  if (mediaPreviews.length === 0) return null;

  return (
    <div className="scrollbar-hide max-h-[30vh] min-h-0 overflow-y-auto">
      <div className="relative rounded-lg p-4">
        <div
          className={`media-preview-grid mx-auto ${
            mediaPreviews.length === 1
              ? "media-preview-grid-1"
              : mediaPreviews.length === 2
                ? "media-preview-grid-2"
                : mediaPreviews.length === 3
                  ? "media-preview-grid-3"
                  : "media-preview-grid-4"
          }`}
        >
          {mediaPreviews.map((preview, index) => (
            <div
              key={index}
              className="media-preview-item group cursor-pointer"
            >
              {preview.type === "image" ? (
                <>
                  <Image
                    src={preview.previewUrl}
                    alt="Preview"
                    fill
                    className="object-cover"
                    sizes="(max-width: 640px) 50vw, (max-width: 768px) 33vw, 25vw"
                  />
                  <button
                    type="button"
                    onClick={() => onRemovePreview(index)}
                    aria-label={`Remove image preview ${index + 1}`}
                    onPointerDown={handleBouncePressPointerDown}
                    onKeyDown={handleBouncePressKeyDown}
                    className="btn btn-cancel absolute top-2 right-2 z-20"
                  >
                    <FontAwesomeIcon icon={faTimes} />
                  </button>
                </>
              ) : (
                <>
                  <video
                    src={preview.previewUrl}
                    aria-label={`Video preview ${index + 1}`}
                    className="absolute inset-0 h-full w-full object-cover"
                    muted
                    loop
                    autoPlay
                  />
                  <button
                    type="button"
                    onClick={() => onRemovePreview(index)}
                    aria-label={`Remove video preview ${index + 1}`}
                    onPointerDown={handleBouncePressPointerDown}
                    onKeyDown={handleBouncePressKeyDown}
                    className="btnRemoveMedia absolute top-1 left-1 z-20 cursor-pointer rounded-full bg-black/70 p-1 text-xs opacity-80 transition-all duration-200 group-hover:opacity-100 hover:scale-100 hover:bg-red-500/90 sm:text-sm"
                  >
                    <FontAwesomeIcon
                      icon={faTimes}
                      className="btn btn-cancel text-lg text-neutral-50 sm:text-sm"
                    />
                  </button>
                </>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export const ImageModal: React.FC<ImageModalProps> = ({
  imageUrl,
  imageUrls,
  onChangeImage,
  onClose
}) => {
  const modalRef = React.useRef<HTMLDivElement>(null);
  const previousFocusRef = React.useRef<HTMLElement | null>(null);
  const touchStartXRef = React.useRef<number | null>(null);
  const touchStartYRef = React.useRef<number | null>(null);
  const orderedImageUrls = React.useMemo(() => {
    const normalized = (imageUrls ?? []).filter(
      (entry): entry is string =>
        typeof entry === "string" && entry.trim() !== ""
    );

    if (normalized.length > 0) {
      return normalized;
    }

    return imageUrl ? [imageUrl] : [];
  }, [imageUrl, imageUrls]);

  const currentIndex = React.useMemo(
    () => orderedImageUrls.indexOf(imageUrl),
    [imageUrl, orderedImageUrls]
  );

  const navigateImage = React.useCallback(
    (direction: -1 | 1) => {
      if (!onChangeImage || orderedImageUrls.length <= 1) {
        return;
      }

      const safeIndex = currentIndex >= 0 ? currentIndex : 0;
      const nextIndex =
        (safeIndex + direction + orderedImageUrls.length) %
        orderedImageUrls.length;

      onChangeImage(orderedImageUrls[nextIndex]);
    },
    [currentIndex, onChangeImage, orderedImageUrls]
  );

  const handleTouchStart = React.useCallback(
    (event: React.TouchEvent<HTMLDivElement>) => {
      const touch = event.touches[0];
      if (!touch) {
        return;
      }

      touchStartXRef.current = touch.clientX;
      touchStartYRef.current = touch.clientY;
    },
    []
  );

  const handleTouchEnd = React.useCallback(
    (event: React.TouchEvent<HTMLDivElement>) => {
      const startX = touchStartXRef.current;
      const startY = touchStartYRef.current;
      const touch = event.changedTouches[0];

      touchStartXRef.current = null;
      touchStartYRef.current = null;

      if (startX === null || startY === null || !touch) {
        return;
      }

      const deltaX = touch.clientX - startX;
      const deltaY = touch.clientY - startY;

      if (Math.abs(deltaX) < 50 || Math.abs(deltaX) <= Math.abs(deltaY)) {
        return;
      }

      navigateImage(deltaX < 0 ? 1 : -1);
    },
    [navigateImage]
  );

  React.useEffect(() => {
    if (!imageUrl) {
      return;
    }

    previousFocusRef.current = document.activeElement as HTMLElement | null;

    const previousBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const focusableSelectors =
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

    const getFocusableElements = (): HTMLElement[] => {
      if (!modalRef.current) {
        return [];
      }
      return Array.from(
        modalRef.current.querySelectorAll<HTMLElement>(focusableSelectors)
      );
    };

    const focusFirst = () => {
      const focusables = getFocusableElements();
      if (focusables.length > 0) {
        focusables[0].focus();
      }
    };

    focusFirst();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" || event.key === "Esc") {
        event.preventDefault();
        onClose();
        return;
      }

      if (event.key === "ArrowLeft") {
        event.preventDefault();
        navigateImage(-1);
        return;
      }

      if (event.key === "ArrowRight") {
        event.preventDefault();
        navigateImage(1);
        return;
      }

      if (event.key !== "Tab") {
        return;
      }

      const focusables = getFocusableElements();
      if (focusables.length === 0) {
        return;
      }

      const firstFocusable = focusables[0];
      const lastFocusable = focusables[focusables.length - 1];

      if (event.shiftKey) {
        if (document.activeElement === firstFocusable) {
          event.preventDefault();
          lastFocusable.focus();
        }
      } else {
        if (document.activeElement === lastFocusable) {
          event.preventDefault();
          firstFocusable.focus();
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);

    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousBodyOverflow;
      if (previousFocusRef.current) {
        previousFocusRef.current.focus();
      }
    };
  }, [imageUrl, navigateImage, onClose]);

  if (!imageUrl) {
    return null;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Image preview"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-lg"
    >
      <div
        ref={modalRef}
        className="relative flex h-[50vh] max-h-[50vh] w-[70vw] max-w-6xl flex-col items-center justify-center"
      >
        <div className="mb-5 flex w-full justify-end">
          <button
            type="button"
            aria-label="Close image preview"
            onClick={onClose}
            onPointerDown={handleBouncePressPointerDown}
            onKeyDown={handleBouncePressKeyDown}
            className="btn btn-cancel"
          >
            <FontAwesomeIcon icon={faTimes} />
          </button>
        </div>
        <div
          className="relative w-full flex-1"
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        >
          <SafeImage
            src={imageUrl}
            alt="Full size"
            fill
            className="object-contain"
            sizes="(max-width: 768px) 90vw, (max-width: 1200px) 80vw, 70vw"
            preload
            fallbackIcon={false}
          />
        </div>
      </div>
    </div>
  );
};
