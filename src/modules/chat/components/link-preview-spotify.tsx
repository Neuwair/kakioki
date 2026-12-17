import { WebsiteLinkPreview } from "@/modules/chat/components/link-preview-website";
import {
  getSpotifyEmbedHeight,
  getSpotifyEmbedUrl
} from "@/modules/chat/utils/link/link-preview-utils";
import { openUrlInNewTab } from "@/modules/chat/utils/link/text-links";
import type { SpotifyPreviewProps } from "@/types/types-media";
import { faExternalLinkAlt, faPlay } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import React from "react";

type SpotifyLinkPreviewProps = SpotifyPreviewProps & {
  compact?: boolean;
};

export const SpotifyLinkPreview: React.FC<SpotifyLinkPreviewProps> = ({
  preview,
  className = "",
  compact = false
}) => {
  const [embedLoaded, setEmbedLoaded] = React.useState(false);
  const handleClick = () => {
    openUrlInNewTab(preview.url);
  };
  const handleLoadEmbed = () => {
    setEmbedLoaded(true);
  };
  const embedUrl = getSpotifyEmbedUrl(preview.url);
  const previewTitle = preview.title || "Spotify";

  if (!embedUrl) {
    return <WebsiteLinkPreview preview={preview} className={className} />;
  }

  return (
    <div
      className={`glass scrollbar-hide flex flex-col-reverse gap-4 ${
        embedLoaded ? "min-h-0" : "max-h-[30vh] min-h-0 overflow-y-auto"
      } ${className}`}
    >
      {embedLoaded ? (
        <iframe
          src={embedUrl}
          width="100%"
          height={compact ? 152 : getSpotifyEmbedHeight(preview.url)}
          allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
          loading="lazy"
          className="block w-full rounded-md border-0"
          title={preview.title || "Spotify preview"}
        />
      ) : (
        <button
          type="button"
          onClick={handleLoadEmbed}
          aria-label="Load Spotify preview"
          className="btn flex items-center justify-center gap-4"
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              handleLoadEmbed();
            }
          }}
        >
          <FontAwesomeIcon icon={faPlay} />
        </button>
      )}

      <div className="flex flex-row items-center justify-between gap-4">
        <div className="flex flex-col gap-2">
          <h3 className="global-font truncate">{preview.title || "Spotify"}</h3>
          <p className="global-font truncate text-white/35">
            {preview.domain || "spotify.com"}
          </p>
        </div>
        <button
          type="button"
          onClick={handleClick}
          aria-label={`Open ${previewTitle} in Spotify`}
          className="btn"
          title="Open in Spotify"
        >
          <FontAwesomeIcon icon={faExternalLinkAlt} />
        </button>
      </div>
    </div>
  );
};
