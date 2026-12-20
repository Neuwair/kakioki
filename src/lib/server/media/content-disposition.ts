import { KAKIOKI_CONFIG } from "@/config/kakioki-config";

const INLINE_SAFE_TYPES = new Set<string>(
  KAKIOKI_CONFIG.csp.inlineSafeMimeTypes
);

export function buildContentDisposition(
  contentType: string,
  fileName: string
): string {
  const disposition = INLINE_SAFE_TYPES.has(contentType)
    ? "inline"
    : "attachment";

  const asciiName = fileName
    .replace(/[^\x20-\x7E]/g, "_")
    .replace(/[\\"]/g, "");

  const encodedName = encodeURIComponent(fileName).replace(
    /['()*]/g,
    (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`
  );
  return `${disposition}; filename="${asciiName}"; filename*=UTF-8''${encodedName}`;
}
