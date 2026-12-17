import { SafeImage } from "@/modules/chat/interface/message-bubble-media";
import { useYouTubePreviewLogic } from "@/modules/chat/utils/link/use-link-previews";
import type { YouTubePreviewProps } from "@/types/types-media";
import { faExternalLinkAlt, faPlay } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import "lite-youtube-embed";
import React from "react";

declare module "react" {
  namespace JSX {
    interface IntrinsicElements {
      "lite-youtube": React.DetailedHTMLProps<
        React.HTMLAttributes<HTMLElement>,
        HTMLElement
      > & {
        videoid: string;
        playlabel?: string;
        params?: string;
        nocookie?: boolean;
      };
    }
  }
}

export const YouTubeLinkPreview: React.FC<YouTubePreviewProps> = ({
  preview,
  className = ""
}) => {
  const { showEmbed, handlePlayClick, handleOpenInNewTab, liteElementRef } =
    useYouTubePreviewLogic(preview);

  const previewTitle = preview.title || "YouTube Video";
  const openInNewTabLabel = `${previewTitle}, opens in a new tab`;
  const imageSrc = preview.image;

  if (showEmbed && preview.youtubeId) {
    return (
      <div
        className={`max-w-full overflow-hidden rounded-lg border border-white/10 bg-black/20 backdrop-blur-sm ${className}`}
      >
        <div className="relative aspect-video">
          <lite-youtube
            key={preview.youtubeId}
            ref={liteElementRef}
            className="block h-full w-full"
            videoid={preview.youtubeId}
            playlabel={`Play ${previewTitle}`}
            aria-label={previewTitle}
            data-title={previewTitle}
            params="modestbranding=1&rel=0"
            nocookie
            style={
              imageSrc ? { backgroundImage: `url("${imageSrc}")` } : undefined
            }
          />
        </div>
        <div className="p-3">
          <div className="flex items-center justify-between">
            <div className="min-w-0 flex-1">
              <h4 className="truncate text-sm font-medium text-neutral-50">
                {preview.title || "YouTube Video"}
              </h4>
              <p className="truncate text-xs text-neutral-50 sm:text-sm">
                {preview.domain}
              </p>
            </div>
            <button
              type="button"
              onClick={handleOpenInNewTab}
              aria-label={openInNewTabLabel}
              className="text-status-item ml-2 p-2 text-xs text-neutral-50/60 transition-colors hover:text-neutral-50 sm:text-sm"
              title="Open in new tab"
            >
              <FontAwesomeIcon
                icon={faExternalLinkAlt}
                className="text-lg sm:text-sm"
              />
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={`Play ${previewTitle}`}
      className={`max-w-full cursor-pointer overflow-hidden rounded-lg border border-white/10 bg-black/20 backdrop-blur-sm transition-all hover:border-white/20 ${className}`}
      onClick={handlePlayClick}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          handlePlayClick();
        }
      }}
    >
      <div className="group relative aspect-video">
        {imageSrc ? (
          <SafeImage
            src={imageSrc}
            alt={preview.title || "YouTube Video"}
            fill
            sizes="640px"
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center">
            <FontAwesomeIcon icon={faPlay} />
          </div>
        )}
        <div className="absolute inset-0 flex items-center justify-center bg-black/65 transition-colors group-hover:bg-black/35">
          <div className="btn global-font cursor-pointer">
            <FontAwesomeIcon icon={faPlay} />
          </div>
        </div>
      </div>

      <div className="p-4">
        <div className="flex items-center justify-between">
          <div className="flex flex-col gap-2">
            <h3 className="global-font">{preview.title || "YouTube Video"}</h3>
            {preview.description && (
              <p className="global-font text-white/45">{preview.description}</p>
            )}
            <p className="global-font truncate text-white/35">
              {preview.domain}
            </p>
          </div>
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              handleOpenInNewTab();
            }}
            aria-label={openInNewTabLabel}
            className="btn global-font cursor-pointer"
            title="Open in new tab"
          >
            <FontAwesomeIcon icon={faExternalLinkAlt} />
          </button>
        </div>
      </div>
    </div>
  );
};
