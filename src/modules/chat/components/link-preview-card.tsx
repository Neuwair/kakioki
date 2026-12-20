import { faExternalLinkAlt } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import React, { ReactNode } from "react";

interface LinkPreviewCardProps {
  className?: string;
  title: string;
  domain: string;
  domainIcon: ReactNode;
  description?: string;
  url: string;
  image?: ReactNode;
}

export const LinkPreviewCard: React.FC<LinkPreviewCardProps> = ({
  className = "",
  title,
  domain,
  domainIcon,
  description,
  url,
  image
}) => {
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Open link preview for ${title}`}
      className={`max-w-full cursor-pointer overflow-hidden rounded-lg border border-white/10 bg-black/20 backdrop-blur-sm transition-all hover:border-white/20 ${className}`}
    >
      {image && <div className="relative h-40 overflow-hidden">{image}</div>}
      <div className="p-3">
        <div className="flex items-start justify-between">
          <div className="min-w-0 flex-1">
            <div className="mb-1 flex items-center gap-2">
              {domainIcon}
              <span className="truncate text-xs text-neutral-50/60 sm:text-sm">
                {domain}
              </span>
            </div>
            <h3 className="mb-1 truncate text-sm font-medium text-neutral-50">
              {title}
            </h3>
            {description && (
              <p className="mb-2 line-clamp-2 text-xs text-neutral-50/70 sm:text-sm">
                {description}
              </p>
            )}
            <p className="truncate text-xs text-neutral-50/50 sm:text-sm">
              {url}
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
    </a>
  );
};
