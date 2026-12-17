import { SpotifyLinkPreview } from "@/modules/chat/components/link-preview-spotify";
import type { InputLinkPreviewCardProps } from "@/types/types-media";
import { faTimes } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import React from "react";

export const SpotifyInputLinkPreviewCard: React.FC<
  InputLinkPreviewCardProps
> = ({ preview, onDismissPreview }) => {
  return (
    <div className="flex flex-col-reverse gap-4">
      <SpotifyLinkPreview className="w-full" preview={preview} compact />

      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => onDismissPreview(preview)}
          aria-label={`Remove preview for ${preview.title || preview.url}`}
          className="btn btn-cancel"
          title="Remove preview"
        >
          <FontAwesomeIcon icon={faTimes} className="text-lg sm:text-sm" />
        </button>
      </div>
    </div>
  );
};
