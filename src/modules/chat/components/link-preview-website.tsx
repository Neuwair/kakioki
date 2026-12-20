import type { WebsiteLinkPreviewProps } from "@/types/types-media";
import { faGlobe } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import Image from "next/image";
import { LinkPreviewCard } from "./link-preview-card";
import React from "react";

export const WebsiteLinkPreview: React.FC<WebsiteLinkPreviewProps> = ({
  preview,
  className = ""
}) => {
  const previewTitle = preview.title || preview.url;
  const previewDomain = (() => {
    try {
      return new URL(preview.url).hostname.replace(/^www\./i, "");
    } catch {
      return preview.domain || "Link preview";
    }
  })();
  let image;
  if (preview.image) {
    image = (
      <Image
        src={preview.image}
        alt={previewTitle}
        width={600}
        height={160}
        className="h-full w-full object-cover transition-transform duration-300 hover:scale-105"
        onError={(event) => {
          const target = event.target as HTMLImageElement;
          target.style.display = "none";
        }}
        unoptimized
      />
    );
  }
  return (
    <LinkPreviewCard
      className={className}
      title={previewTitle}
      domain={previewDomain}
      domainIcon={
        <FontAwesomeIcon
          icon={faGlobe}
          className="shrink-0 text-lg text-neutral-50/60 sm:text-sm"
        />
      }
      description={preview.description}
      url={preview.url}
      image={image}
    />
  );
};
