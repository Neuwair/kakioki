import Image from "next/image";
import { openUrlInNewTab } from "@/modules/chat/utils/link/text-links";
import type { InputLinkPreviewCardProps } from "@/types/types-media";
import { faGlobe, faPlay, faTimes } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import React, { useState } from "react";

export const WebsiteInputLinkPreviewCard: React.FC<
  InputLinkPreviewCardProps
> = ({ preview, onDismissPreview }) => {
  const [imageError, setImageError] = useState(false);
  const handleClick = () => {
    openUrlInNewTab(preview.url);
  };
  const previewTitle = preview.title || preview.url;
  const previewDomain = preview.domain || "Link preview";

  return (
    <div className="glass scrollbar-hide flex max-h-[30vh] min-h-0 flex-col-reverse gap-4 overflow-y-auto">
      <button
        type="button"
        onClick={handleClick}
        aria-label={`Open preview for ${previewTitle}`}
        className="btn flex gap-4"
        title="Open preview"
      >
        <div className="rounded-ui relative flex h-20 w-60">
          {preview.image && !imageError ? (
            <Image
              src={preview.image}
              alt={previewTitle}
              fill
              sizes="60px"
              className="rounded-ui object-cover"
              referrerPolicy="no-referrer"
              loading="lazy"
              decoding="async"
              unoptimized
              onError={() => setImageError(true)}
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-white/5 text-neutral-50/50">
              <FontAwesomeIcon
                icon={preview.type === "youtube" ? faPlay : faGlobe}
                className="text-lg sm:text-sm"
              />
            </div>
          )}
        </div>

        <div className="flex flex-col items-start justify-center gap-4 text-start">
          <h4 className="global-font line-clamp-2 cursor-pointer leading-tight font-semibold">
            {previewTitle}
          </h4>
          <p className="global-font line-clamp-2 cursor-pointer leading-none font-semibold text-white/35">
            {previewDomain}
          </p>
        </div>
      </button>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => onDismissPreview(preview)}
          aria-label={`Remove preview for ${previewTitle}`}
          className="btn btn-cancel"
          title="Remove preview"
        >
          <FontAwesomeIcon icon={faTimes} className="text-lg sm:text-sm" />
        </button>
      </div>
    </div>
  );
};
