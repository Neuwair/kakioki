import type { LinkPreview as LinkPreviewType } from "@/types/types-media";

const SPOTIFY_HOSTS = new Set([
  "open.spotify.com",
  "spotify.com",
  "www.open.spotify.com",
  "spotify.link"
]);

const SPOTIFY_ID_REGEX = /^[A-Za-z0-9]{22}$/;

export function isSpotifyPreview(preview: LinkPreviewType): boolean {
  try {
    return SPOTIFY_HOSTS.has(new URL(preview.url).hostname.toLowerCase());
  } catch {
    return false;
  }
}

export function getSpotifyEmbedUrl(url: string): string | null {
  try {
    const parsedUrl = new URL(url);
    const host = parsedUrl.hostname.toLowerCase();

    if (
      host !== "open.spotify.com" &&
      host !== "www.open.spotify.com" &&
      host !== "spotify.com"
    ) {
      return null;
    }

    const segments = parsedUrl.pathname
      .split("/")
      .filter(Boolean)
      .filter((segment) => !segment.startsWith("intl-"));

    const resourceIndex = segments.findIndex((segment) =>
      ["track", "album", "playlist", "artist", "episode", "show"].includes(
        segment
      )
    );

    if (resourceIndex === -1 || !segments[resourceIndex + 1]) {
      return null;
    }

    const resourceType = segments[resourceIndex];
    const resourceId = segments[resourceIndex + 1];

    if (!SPOTIFY_ID_REGEX.test(resourceId)) {
      return null;
    }
    return `https://open.spotify.com/embed/${resourceType}/${resourceId}?utm_source=generator&theme=0`;
  } catch {
    return null;
  }
}

export function getSpotifyEmbedHeight(url: string): number {
  const embedUrl = getSpotifyEmbedUrl(url);

  if (!embedUrl) {
    return 152;
  }

  if (
    embedUrl.includes("/album/") ||
    embedUrl.includes("/playlist/") ||
    embedUrl.includes("/artist/") ||
    embedUrl.includes("/show/")
  ) {
    return 352;
  }

  return 152;
}
