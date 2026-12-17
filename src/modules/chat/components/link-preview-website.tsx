import { openUrlInNewTab } from "@/modules/chat/utils/link/text-links";
import type { WebsiteLinkPreviewProps } from "@/types/types-media";
import { faExternalLinkAlt, faGlobe } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import Image from "next/image";
import React from "react";

export const WebsiteLinkPreview: React.FC<WebsiteLinkPreviewProps> = ({
  preview,
  className = ""
}) => {
  const handleClick = () => {
    openUrlInNewTab(preview.url);
  };
  const previewTitle = preview.title || preview.url;
  const previewDomain = (() => {
    try {
      return new URL(preview.url).hostname.replace(/^www\./i, "");
    } catch {
      return preview.domain || "Link preview";
    }
  })();

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={`Open link preview for ${previewTitle}`}
      className={`max-w-full cursor-pointer overflow-hidden rounded-lg border border-white/10 bg-black/20 backdrop-blur-sm transition-all hover:border-white/20 ${className}`}
      onClick={handleClick}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          handleClick();
        }
      }}
    >
      {preview.image && (
        <div className="relative h-40 overflow-hidden">
          <Image
            src={preview.image}
            alt={preview.title || "Website preview"}
            width={600}
            height={160}
            className="h-full w-full object-cover transition-transform duration-300 hover:scale-105"
            onError={(event) => {
              const target = event.target as HTMLImageElement;
              target.style.display = "none";
            }}
            unoptimized
          />
        </div>
      )}

      <div className="p-3">
        <div className="flex items-start justify-between">
          <div className="min-w-0 flex-1">
            <div className="mb-1 flex items-center gap-2">
              <FontAwesomeIcon
                icon={faGlobe}
                className="shrink-0 text-lg text-neutral-50/60 sm:text-sm"
              />
              <span className="truncate text-xs text-neutral-50/60 sm:text-sm">
                {previewDomain}
              </span>
            </div>
            <h3 className="mb-1 truncate text-sm font-medium text-neutral-50">
              {previewTitle}
            </h3>
            {preview.description && (
              <p className="mb-2 line-clamp-2 text-xs text-neutral-50/70 sm:text-sm">
                {preview.description}
              </p>
            )}
            <p className="truncate text-xs text-neutral-50/50 sm:text-sm">
              {preview.url}
            </p>
          </div>
          <div className="ml-2 shrink-0">
            <FontAwesomeIcon
              icon={faExternalLinkAlt}
              className="text-lg text-neutral-50/60 transition-colors hover:text-neutral-50 sm:text-sm"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
