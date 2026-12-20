"use client";

import { WebsiteLinkPreview } from "@/modules/chat/components/link-preview-website";
import { YouTubeLinkPreview } from "@/modules/chat/components/link-preview-youtube";
import type { LinkPreviewProps } from "@/types/types-media";
import React from "react";

export const LinkPreview: React.FC<LinkPreviewProps> = ({
  preview,
  className = ""
}) => {
  if (preview.type === "youtube") {
    return <YouTubeLinkPreview preview={preview} className={className} />;
  }

  return <WebsiteLinkPreview preview={preview} className={className} />;
};

export { InputLinkPreviewArea } from "@/modules/chat/components/composer-link-manager";
