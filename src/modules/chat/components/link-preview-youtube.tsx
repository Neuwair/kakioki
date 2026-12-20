import type { YouTubePreviewProps } from "@/types/types-media";
import { faExternalLinkAlt } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import Image from "next/image";
import { LinkPreviewCard } from "./link-preview-card";
import React from "react";

export const YouTubeLinkPreview: React.FC<YouTubePreviewProps> = ({
  preview,
  className = ""
}) => {
  const previewTitle = preview.title || "YouTube Video";
  const previewDomain = preview.domain || "Link preview";
  let image;
  if (preview.image) {
    image = (
      <Image
        src={preview.image}
        alt={previewTitle}
        width={600}
        height={160}
        className="h-full w-full object-cover transition-transform duration-300 hover:scale-105"
        referrerPolicy="no-referrer"
        loading="lazy"
        decoding="async"
        unoptimized
        onError={(event) => {
          const target = event.target as HTMLImageElement;
          target.style.display = "none";
        }}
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
          icon={faExternalLinkAlt}
          className="shrink-0 text-lg text-neutral-50/60 sm:text-sm"
        />
      }
      description={preview.description}
      url={preview.url}
      image={image}
    />
  );
};
