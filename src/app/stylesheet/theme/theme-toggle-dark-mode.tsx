"use client";

import { KAKIOKI_CONFIG } from "@/config/kakioki-config";
import {
  handleBouncePressKeyDown,
  handleBouncePressPointerDown
} from "@/lib/client/ui/bounce-press";
import type { DarkModePreference } from "@/types/types-user";
import { faMoon, faCircleHalfStroke } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { usePathname } from "next/navigation";
import React, { useCallback, useEffect, useState } from "react";

const getStoredDarkMode = (): DarkModePreference => {
  try {
    const stored = localStorage.getItem(KAKIOKI_CONFIG.ui.storageKey);
    return stored === "dark" ? "dark" : stored === "light" ? "light" : null;
  } catch {
    return null;
  }
};

const setDocumentDarkMode = (theme: DarkModePreference) => {
  if (theme === "dark") {
    document.documentElement.setAttribute("dark-mode", "dark");
  } else {
    document.documentElement.removeAttribute("dark-mode");
  }
};

const applyDarkMode = (theme: DarkModePreference, pathname: string) => {
  if (pathname === "/") {
    document.documentElement.removeAttribute("dark-mode");
    return;
  }

  setDocumentDarkMode(theme);
};

export const DarkModeInitializer: React.FC = () => {
  const pathname = usePathname();

  useEffect(() => {
    const storedDarkMode = getStoredDarkMode();
    applyDarkMode(storedDarkMode, pathname ?? "/");
    document
      .querySelectorAll("script:not([nonce])")
      .forEach((s) => s.setAttribute("nonce", ""));
  }, [pathname]);

  return null;
};

const DarkModeToggle: React.FC = () => {
  const [isDark, setIsDark] = useState(() => {
    try {
      const stored = localStorage.getItem(KAKIOKI_CONFIG.ui.storageKey);
      return stored === "dark";
    } catch {
      return false;
    }
  });

  useEffect(() => {
    setDocumentDarkMode(isDark ? "dark" : null);
  }, [isDark]);

  const toggle = useCallback(() => {
    setIsDark((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(
          KAKIOKI_CONFIG.ui.storageKey,
          next ? "dark" : "light"
        );
      } catch {}
      setDocumentDarkMode(next ? "dark" : null);
      return next;
    });
  }, []);

  return (
    <button
      type="button"
      className="btn"
      onPointerDown={handleBouncePressPointerDown}
      onKeyDown={handleBouncePressKeyDown}
      onClick={toggle}
      aria-pressed={isDark}
      aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
    >
      <FontAwesomeIcon
        aria-hidden="true"
        icon={isDark ? faMoon : faCircleHalfStroke}
      />
    </button>
  );
};

export default DarkModeToggle;
