"use client";

import { AvatarUploadModal } from "@/modules/media/interface/upload-avatar";
import React from "react";
import type { AvatarFormProps } from "@/types/types-auth";

export const AvatarForm: React.FC<AvatarFormProps> = ({
  userId,
  onSkip,
  onUploadSuccess
}) => {
  const [showUploadModal, setShowUploadModal] = React.useState(false);

  const handleUploadClick = () => {
    setShowUploadModal(true);
  };

  const handleModalClose = () => {
    setShowUploadModal(false);
  };

  const handleUploadSuccess = () => {
    setShowUploadModal(false);
    onUploadSuccess();
  };

  return (
    <>
      {!showUploadModal && (
        <div
          role="region"
          aria-labelledby="avatar-form-title"
          className="glass box-interface"
        >
          <div className="flex flex-col text-center">
            <h2 id="avatar-form-title" className="font-title py-4">
              KAKiOKi
            </h2>
            <p className="font-sub-title py-4">
              Would you like to upload an avatar?
            </p>
          </div>

          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={handleUploadClick}
              aria-label="Upload avatar"
              className="btn"
            >
              Upload avatar
            </button>
            <button
              type="button"
              onClick={onSkip}
              aria-label="Skip avatar upload"
              className="btn"
            >
              Skip
            </button>
          </div>
        </div>
      )}

      <AvatarUploadModal
        isOpen={showUploadModal}
        onClose={handleModalClose}
        userId={userId ?? undefined}
        onUploadSuccess={handleUploadSuccess}
      />
    </>
  );
};
