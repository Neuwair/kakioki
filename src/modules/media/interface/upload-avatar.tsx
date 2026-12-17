"use client";

import {
  handleBouncePressKeyDown,
  handleBouncePressPointerDown
} from "@/lib/client/ui/bounce-press";
import { SafeImage } from "@/modules/chat/interface/message-bubble-media";
import { UseAvatarModalLogic } from "@/modules/media/hooks/use-avatar-modal";
import { faUpload } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import React, { useEffect } from "react";
import { ImageCropper } from "./image-cropper";

interface AvatarUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  userId?: number;
  onUploadSuccess?: () => void;
}

export const AvatarUploadModal: React.FC<AvatarUploadModalProps> = ({
  isOpen,
  onClose,
  userId,
  onUploadSuccess
}) => {
  const {
    selectedFile,
    previewUrl,
    croppedBlob,
    showCropper,
    isUploading,
    error,
    fileInputRef,
    handleFileChange,
    handleUploadClick,
    handleCropComplete,
    handleCropCancel,
    handleSubmit,
    resetState
  } = UseAvatarModalLogic(onClose, userId, onUploadSuccess);

  useEffect(() => {
    if (isOpen) {
      resetState();
    }
  }, [isOpen, resetState]);

  if (!isOpen) return null;

  return (
    <>
      {showCropper && previewUrl && (
        <ImageCropper
          imageSrc={previewUrl}
          onCropComplete={handleCropComplete}
          onCancel={handleCropCancel}
        />
      )}

      {!showCropper && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="avatar-upload-title"
          aria-describedby="avatar-upload-description"
          className="glass box-interface"
          onClick={(e) => e.stopPropagation()}
        >
          <form
            aria-labelledby="avatar-upload-title"
            aria-busy={isUploading}
            onSubmit={handleSubmit}
            className="flex flex-col gap-4"
          >
            <div className="flex justify-center py-4">
              {previewUrl && !showCropper ? (
                <div className="relative h-60 w-60">
                  <SafeImage
                    src={previewUrl}
                    alt="Preview"
                    fill
                    sizes="60px"
                    className="rounded-full object-cover"
                  />
                </div>
              ) : (
                <button
                  type="button"
                  className="rounded-ui btn h-60 w-60"
                  onClick={handleUploadClick}
                  onPointerDown={handleBouncePressPointerDown}
                  onKeyDown={handleBouncePressKeyDown}
                  aria-label="Choose an avatar image"
                >
                  <div className="">
                    <FontAwesomeIcon
                      icon={faUpload}
                      aria-hidden="true"
                      size="4x"
                    />
                  </div>
                </button>
              )}
            </div>

            <input
              type="file"
              id="avatar-file-input"
              name="avatarFile"
              ref={fileInputRef}
              accept="image/*"
              onChange={handleFileChange}
              autoComplete="off"
              style={{
                position: "absolute",
                left: "-9999px",
                width: 1,
                height: 1
              }}
            />

            {error && (
              <div role="alert" aria-live="assertive" className="error-alert">
                {error}
              </div>
            )}

            <div className="flex flex-col gap-2">
              <button
                type="submit"
                className="btn-accept btn"
                onPointerDown={handleBouncePressPointerDown}
                onKeyDown={handleBouncePressKeyDown}
                disabled={(!selectedFile && !croppedBlob) || isUploading}
              >
                {isUploading ? (
                  <span className="flex items-center justify-center gap-2">
                    <span aria-hidden="true" className="loading-spinner-icon" />
                    Uploading...
                  </span>
                ) : (
                  "Save"
                )}
              </button>

              <button
                type="button"
                className="btn-cancel btn"
                onClick={onClose}
                onPointerDown={handleBouncePressPointerDown}
                onKeyDown={handleBouncePressKeyDown}
                disabled={isUploading}
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
};
