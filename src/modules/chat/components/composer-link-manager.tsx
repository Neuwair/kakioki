import { WebsiteInputLinkPreviewCard } from "@/modules/chat/components/composer-link-website";
import type { InputLinkPreviewAreaProps } from "@/types/types-media";
import React from "react";

export const InputLinkPreviewArea: React.FC<InputLinkPreviewAreaProps> = ({
  linkPreviews,
  isLoading,
  error,
  onDismissPreview,
  className = ""
}) => {
  if (!isLoading && linkPreviews.length === 0 && !error) {
    return null;
  }

  const activePreview = linkPreviews[0];

  return (
    <div className={`mb-4 flex flex-col ${className}`}>
      <div className="flex flex-col gap-4">
        {isLoading && (
          <div
            role="status"
            aria-live="polite"
            className="flex items-center gap-4 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-neutral-50/70"
          >
            <span
              aria-hidden="true"
              className="loading-spinner h-4 w-4 animate-spin"
            />
            <span>Loading link preview...</span>
          </div>
        )}

        {error && !isLoading && (
          <div role="alert" aria-live="assertive" className="alert-error-globe">
            {error}
          </div>
        )}

        {activePreview ? (
          <WebsiteInputLinkPreviewCard
            key={activePreview.url}
            preview={activePreview}
            onDismissPreview={onDismissPreview}
          />
        ) : null}
      </div>
    </div>
  );
};
