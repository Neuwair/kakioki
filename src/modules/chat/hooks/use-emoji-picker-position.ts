"use client";

import type {
  PickerPosition,
  UseEmojiPickerLogicOptions
} from "@/types/types-emoji-picker";
import { useCallback, useLayoutEffect, useState } from "react";

export function useEmojiPickerPosition(
  isOpen: boolean,
  options: UseEmojiPickerLogicOptions
) {
  const { placement = "above", triggerRef } = options;
  const [portalElement] = useState<HTMLElement | null>(() =>
    typeof document === "undefined" ? null : document.body
  );
  const [position, setPosition] = useState<PickerPosition>({
    left: 0,
    top: null,
    bottom: 0,
    ready: false
  });

  const updatePosition = useCallback(() => {
    if (typeof document === "undefined" || typeof window === "undefined") {
      return;
    }
    const emojiButton =
      triggerRef?.current ?? document.querySelector(".emoji-button");
    if (!emojiButton) {
      setPosition((previous) => ({ ...previous, ready: false }));
      return;
    }
    const rect = emojiButton.getBoundingClientRect();
    setPosition({
      left: rect.left,
      top: placement === "below" ? rect.bottom + 12 : null,
      bottom: placement === "above" ? window.innerHeight - rect.top + 20 : null,
      ready: true
    });
  }, [placement, triggerRef]);

  useLayoutEffect(() => {
    if (!isOpen) {
      return;
    }
    updatePosition();
    const handleResize = () => updatePosition();
    window.addEventListener("resize", handleResize);
    return () => {
      window.removeEventListener("resize", handleResize);
    };
  }, [isOpen, updatePosition]);

  return {
    portalElement,
    position: isOpen ? position : { ...position, ready: false }
  };
}
