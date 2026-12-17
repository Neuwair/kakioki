"use client";

import { KAKIOKI_CONFIG } from "@/config/kakioki-config";
import type { LinkPreview } from "@/types/types-media";
import { find } from "linkifyjs";
import { useCallback, useEffect, useRef, useState } from "react";
import { isHttpUrl, openUrlInNewTab } from "./text-links";

const YOUTUBE_ID_REGEX = KAKIOKI_CONFIG.linkify.youtubeIdPattern;

function isString(value: unknown): value is string {
  return typeof value === "string";
}

export function isValidLinkPreview(preview: unknown): preview is LinkPreview {
  if (!preview || typeof preview !== "object") {
    return false;
  }
  const p = preview as LinkPreview;
  if (!isString(p.url) || !isHttpUrl(p.url) || p.url.length > 2048) {
    return false;
  }
  if (p.type !== "youtube" && p.type !== "website") {
    return false;
  }
  if (p.type === "youtube") {
    if (
      !isString(p.youtubeId) ||
      p.youtubeId.length === 0 ||
      !YOUTUBE_ID_REGEX.test(p.youtubeId)
    ) {
      return false;
    }
  }
  if (p.youtubeId !== undefined && p.type !== "youtube") {
    return false;
  }
  if (
    p.image !== undefined &&
    (!isString(p.image) || !isHttpUrl(p.image) || p.image.length > 2048)
  ) {
    return false;
  }
  if (p.title !== undefined && (!isString(p.title) || p.title.length > 500)) {
    return false;
  }
  if (
    p.description !== undefined &&
    (!isString(p.description) || p.description.length > 1000)
  ) {
    return false;
  }
  if (
    p.domain !== undefined &&
    (!isString(p.domain) || p.domain.length > 253)
  ) {
    return false;
  }
  return true;
}

const isRetryableStatus = (status: number): boolean =>
  status === 408 || status === 424 || status === 429 || status >= 500;

export const useYouTubePreviewLogic = (preview: LinkPreview) => {
  const [showEmbed, setShowEmbed] = useState(false);
  const liteElementRef = useRef<HTMLElement | null>(null);

  const handlePlayClick = useCallback(() => {
    setShowEmbed(true);
  }, []);

  const handleOpenInNewTab = useCallback(() => {
    openUrlInNewTab(preview.url);
  }, [preview.url]);

  useEffect(() => {
    if (!showEmbed) {
      return;
    }
    if (!preview.youtubeId) {
      return;
    }
    const element = liteElementRef.current;
    if (!element) {
      return;
    }
    const rafId = window.requestAnimationFrame(() => {
      try {
        (element as HTMLElement & { activate?: () => unknown }).activate?.();
      } catch {}
    });
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [showEmbed, preview.youtubeId]);

  return {
    showEmbed,
    handlePlayClick,
    handleOpenInNewTab,
    liteElementRef
  } as const;
};

export interface UseInputLinkPreviewsReturn {
  linkPreviews: LinkPreview[];
  isLoading: boolean;
  error: string | null;
  updateText: (text: string) => void;
  dismissPreview: (preview: LinkPreview) => void;
  clearPreviews: () => void;
  hasActivePreviews: boolean;
}

export const useInputLinkPreviews = (
  debounceMs: number = KAKIOKI_CONFIG.linkify.debounceMs
): UseInputLinkPreviewsReturn => {
  const [linkPreviews, setLinkPreviews] = useState<LinkPreview[]>([]);
  const dismissedUrlsRef = useRef<Set<string>>(new Set());
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const debounceTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const lastRequestedUrlRef = useRef<string | null>(null);
  const requestedByPreviewRef = useRef<WeakMap<LinkPreview, string>>(
    new WeakMap()
  );

  const abortRequest = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
  }, []);

  const abortAndClearTimers = useCallback(() => {
    if (debounceTimeoutRef.current) {
      clearTimeout(debounceTimeoutRef.current);
      debounceTimeoutRef.current = null;
    }
    abortRequest();
  }, [abortRequest]);

  const clearPreviewState = useCallback(() => {
    setLinkPreviews([]);
    lastRequestedUrlRef.current = null;
    setError(null);
    setIsLoading(false);
  }, []);

  const setPreviewFailure = useCallback(() => {
    setError("Failed to load link previews");
    setLinkPreviews([]);
    setIsLoading(false);
  }, []);

  const fetchPreviewsForTextCb = useCallback(
    async (text: string) => {
      const urlLinks = find(text, "url");
      const urls = urlLinks.map((link) => link.href);
      const firstEligibleUrl = urls.find(
        (url) => !dismissedUrlsRef.current.has(url)
      );

      if (!firstEligibleUrl) {
        abortRequest();
        clearPreviewState();
        return;
      }

      if (lastRequestedUrlRef.current === firstEligibleUrl) {
        return;
      }

      abortRequest();

      const controller = new AbortController();
      abortControllerRef.current = controller;
      lastRequestedUrlRef.current = firstEligibleUrl;

      setIsLoading(true);
      setError(null);

      try {
        const response = await fetch(KAKIOKI_CONFIG.linkify.previewEndpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url: firstEligibleUrl }),
          signal: controller.signal
        });

        if (controller.signal.aborted) return;

        if (!response.ok) {
          if (isRetryableStatus(response.status)) {
            lastRequestedUrlRef.current = null;
          }
          setPreviewFailure();
          return;
        }

        let preview: LinkPreview;
        try {
          preview = (await response.json()) as LinkPreview;
        } catch {
          lastRequestedUrlRef.current = null;
          setPreviewFailure();
          return;
        }

        if (controller.signal.aborted) return;

        if (!isValidLinkPreview(preview)) {
          lastRequestedUrlRef.current = null;
          setPreviewFailure();
          return;
        }

        requestedByPreviewRef.current.set(preview, firstEligibleUrl);
        setLinkPreviews([preview]);
      } catch (err) {
        if (controller.signal.aborted) return;
        lastRequestedUrlRef.current = null;
        console.error("Error fetching link previews:", err);
        setPreviewFailure();
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
          abortControllerRef.current = null;
        }
      }
    },
    [abortRequest, clearPreviewState, setPreviewFailure]
  );

  const updateText = useCallback(
    (text: string) => {
      if (debounceTimeoutRef.current) {
        clearTimeout(debounceTimeoutRef.current);
        debounceTimeoutRef.current = null;
      }

      if (!text.trim()) {
        abortRequest();
        clearPreviewState();
        return;
      }

      debounceTimeoutRef.current = setTimeout(() => {
        fetchPreviewsForTextCb(text);
      }, debounceMs);
    },
    [fetchPreviewsForTextCb, debounceMs, abortRequest, clearPreviewState]
  );

  useEffect(() => {
    return () => {
      abortAndClearTimers();
    };
  }, [abortAndClearTimers]);

  const dismissPreview = useCallback((preview: LinkPreview) => {
    const requestedUrl = requestedByPreviewRef.current.get(preview);
    const controller = abortControllerRef.current;
    const wasAborting =
      controller !== null && lastRequestedUrlRef.current === requestedUrl;
    if (wasAborting) {
      controller.abort();
      abortControllerRef.current = null;
      lastRequestedUrlRef.current = null;
    }
    if (requestedUrl) {
      dismissedUrlsRef.current.add(requestedUrl);
    }
    setLinkPreviews((prev) => prev.filter((item) => item !== preview));
    if (wasAborting) {
      setIsLoading(false);
    }
  }, []);

  const clearPreviews = useCallback(() => {
    abortAndClearTimers();
    dismissedUrlsRef.current = new Set();
    clearPreviewState();
  }, [abortAndClearTimers, clearPreviewState]);

  const hasActivePreviews = linkPreviews.length > 0 || isLoading;

  return {
    linkPreviews,
    isLoading,
    error,
    updateText,
    dismissPreview,
    clearPreviews,
    hasActivePreviews
  };
};
