import { describe, expect, it } from "vitest";
import {
  getSpotifyEmbedHeight,
  getSpotifyEmbedUrl,
  isSpotifyPreview
} from "./link-preview-utils";

const SPOTIFY_ID = "1234567890abcdefghijkl";

const previewFor = (url: string) => ({ url, type: "website" as const });

const embedUrlFor = (resourceType: string, resourceId: string) =>
  `https://open.spotify.com/embed/${resourceType}/${resourceId}?utm_source=generator&theme=0`;

describe("isSpotifyPreview", () => {
  it("detects a track URL on open.spotify.com", () => {
    expect(
      isSpotifyPreview(
        previewFor(`https://open.spotify.com/track/${SPOTIFY_ID}`)
      )
    ).toBe(true);
  });

  it("detects spotify.link short links", () => {
    expect(isSpotifyPreview(previewFor("https://spotify.link/ab12cd"))).toBe(
      true
    );
  });

  it("rejects lookalike hosts", () => {
    expect(
      isSpotifyPreview(
        previewFor(`https://open.spotify.com.evil.com/track/${SPOTIFY_ID}`)
      )
    ).toBe(false);
    expect(
      isSpotifyPreview({
        url: "https://evil.example/track/x",
        type: "website" as const,
        domain: "spotify.com"
      })
    ).toBe(false);
  });

  it("returns false when the URL does not parse", () => {
    expect(isSpotifyPreview(previewFor("not a url"))).toBe(false);
  });
});

describe("getSpotifyEmbedUrl", () => {
  it("builds an embed URL for a track", () => {
    expect(
      getSpotifyEmbedUrl(`https://open.spotify.com/track/${SPOTIFY_ID}`)
    ).toBe(embedUrlFor("track", SPOTIFY_ID));
  });

  it("builds an embed URL for an album", () => {
    expect(
      getSpotifyEmbedUrl(`https://open.spotify.com/album/${SPOTIFY_ID}`)
    ).toBe(embedUrlFor("album", SPOTIFY_ID));
  });

  it("builds an embed URL for a playlist under a user path", () => {
    expect(
      getSpotifyEmbedUrl(
        `https://open.spotify.com/user/someuser/playlist/${SPOTIFY_ID}`
      )
    ).toBe(embedUrlFor("playlist", SPOTIFY_ID));
  });

  it("strips an intl-de locale segment and ignores the si query parameter", () => {
    expect(
      getSpotifyEmbedUrl(
        `https://open.spotify.com/intl-de/track/${SPOTIFY_ID}?si=abc123xyz`
      )
    ).toBe(embedUrlFor("track", SPOTIFY_ID));
  });

  it("accepts www.open.spotify.com as a host", () => {
    expect(
      getSpotifyEmbedUrl(`https://www.open.spotify.com/track/${SPOTIFY_ID}`)
    ).toBe(embedUrlFor("track", SPOTIFY_ID));
  });

  it("returns null for spotify.link short links", () => {
    expect(getSpotifyEmbedUrl("https://spotify.link/ab12cd")).toBeNull();
  });

  it("returns null for malformed resource IDs", () => {
    expect(
      getSpotifyEmbedUrl(`https://open.spotify.com/track/${SPOTIFY_ID}7`)
    ).toBeNull();
    expect(
      getSpotifyEmbedUrl("https://open.spotify.com/track/not-a-valid-id!")
    ).toBeNull();
  });

  it("returns null for lookalike hosts", () => {
    expect(
      getSpotifyEmbedUrl(
        `https://open.spotify.com.evil.com/track/${SPOTIFY_ID}`
      )
    ).toBeNull();
  });
});

describe("getSpotifyEmbedHeight", () => {
  it.each([
    ["track", 152],
    ["episode", 152],
    ["album", 352],
    ["playlist", 352],
    ["artist", 352],
    ["show", 352]
  ] as const)("returns the correct height for %s", (resourceType, height) => {
    expect(
      getSpotifyEmbedHeight(
        `https://open.spotify.com/${resourceType}/${SPOTIFY_ID}`
      )
    ).toBe(height);
  });
});
