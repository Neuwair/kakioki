"use client";

import { KAKIOKI_CONFIG } from "@/config/kakioki-config";
import type { PickerTheme } from "@/types/types-emoji-picker";
import { useEffect, useState } from "react";

function resolveEmojiPickerTheme(): PickerTheme {
  if (typeof document === "undefined") {
    return "light";
  }
  return document.documentElement.getAttribute("dark-mode") === "dark"
    ? "dark"
    : "light";
}

export function useEmojiPickerTheme() {
  const [theme, setTheme] = useState<PickerTheme>(() =>
    resolveEmojiPickerTheme()
  );

  useEffect(() => {
    if (typeof document === "undefined") {
      return;
    }
    const observer =
      typeof MutationObserver !== "undefined"
        ? new MutationObserver(() => {
            setTheme(resolveEmojiPickerTheme());
          })
        : null;
    observer?.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["dark-mode"]
    });
    const handleStorage = (event: StorageEvent) => {
      if (event.key === KAKIOKI_CONFIG.ui.storageKey) {
        setTheme(resolveEmojiPickerTheme());
      }
    };
    if (typeof window !== "undefined") {
      window.addEventListener("storage", handleStorage);
    }
    return () => {
      observer?.disconnect();
      if (typeof window !== "undefined") {
        window.removeEventListener("storage", handleStorage);
      }
    };
  }, []);

  return theme;
}
