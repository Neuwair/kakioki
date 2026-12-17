"use client";

import { SpotifyLinkPreview } from "@/modules/chat/components/link-preview-spotify";
import { WebsiteLinkPreview } from "@/modules/chat/components/link-preview-website";
import { YouTubeLinkPreview } from "@/modules/chat/components/link-preview-youtube";
import { isSpotifyPreview } from "@/modules/chat/utils/link/link-preview-utils";
import type { LinkPreviewProps } from "@/types/types-media";
import React from "react";

export const LinkPreview: React.FC<LinkPreviewProps> = ({
  preview,
  className = ""
}) => {
  if (isSpotifyPreview(preview)) {
    return <SpotifyLinkPreview preview={preview} className={className} />;
  }

  if (preview.type === "youtube") {
    return <YouTubeLinkPreview preview={preview} className={className} />;
  }

  return <WebsiteLinkPreview preview={preview} className={className} />;
};

export { InputLinkPreviewArea } from "@/modules/chat/components/composer-link-manager";
