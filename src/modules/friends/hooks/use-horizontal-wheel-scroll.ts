"use client";

import { useCallback, useEffect, useRef } from "react";
import type { UseHorizontalWheelScrollReturn } from "@/types/types-user";

export function useHorizontalWheelScroll(): UseHorizontalWheelScrollReturn {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const lastScrollTime = useRef(0);

  const handleWheel = useCallback((event: WheelEvent) => {
    const el = scrollRef.current;
    if (!el) return;

    const now = Date.now();
    if (now - lastScrollTime.current < 16) return;
    lastScrollTime.current = now;

    const canScroll = el.scrollWidth > el.clientWidth;
    if (canScroll && Math.abs(event.deltaY) > Math.abs(event.deltaX)) {
      event.preventDefault();
      event.stopPropagation();

      const scrollAmount = event.deltaY * 2.5;
      el.scrollBy({
        left: scrollAmount,
        behavior: "smooth"
      });
    }
  }, []);

  useEffect(() => {
    const element = scrollRef.current;
    if (!element) {
      return;
    }

    const listener = (event: WheelEvent) => handleWheel(event);
    element.addEventListener("wheel", listener, {
      passive: false,
      capture: true
    });

    return () => {
      element.removeEventListener("wheel", listener, true);
    };
  }, [handleWheel]);

  return { scrollRef };
}
