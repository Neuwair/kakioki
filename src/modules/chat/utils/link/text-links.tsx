"use client";

import { KAKIOKI_CONFIG } from "@/config/kakioki-config";
import Linkify from "linkify-react";
import React, { useMemo } from "react";

const LINKIFY_CONFIG = KAKIOKI_CONFIG.linkify;

export function isHttpUrl(url: unknown): url is string {
  if (typeof url !== "string") {
    return false;
  }
  try {
    const parsed = new URL(url);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function openUrlInNewTab(url: string) {
  if (!isHttpUrl(url)) return;
  window.open(url, "_blank", "noopener,noreferrer");
}

function formatLinkedText(
  value: string,
  type: string,
  maxUrlLength: number
): string {
  if (type !== "url" || value.length <= maxUrlLength) {
    return value;
  }
  return value.substring(0, maxUrlLength - 3) + "...";
}

const linkifyOptions = {
  target: "_blank",
  rel: "noopener noreferrer",
  className: "text-blue-300 hover:text-blue-200 underline break-all"
};

interface TextWithLinksProps {
  text: string;
  className?: string;
  maxUrlLength?: number;
}

export const TextWithLinks = React.memo(function TextWithLinks({
  text,
  className = "",
  maxUrlLength = LINKIFY_CONFIG.textWithLinksMaxUrlLength
}: TextWithLinksProps) {
  const customOptions = useMemo(
    () => ({
      ...linkifyOptions,
      format: (value: string, type: string) => {
        return formatLinkedText(value, type, maxUrlLength);
      }
    }),
    [maxUrlLength]
  );

  return (
    <span className={className}>
      <Linkify options={customOptions}>{text}</Linkify>
    </span>
  );
});
