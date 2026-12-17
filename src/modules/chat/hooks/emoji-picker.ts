"use client";

import { useEmojiPickerPosition } from "@/modules/chat/hooks/use-emoji-picker-position";
import { useEmojiPickerTheme } from "@/modules/chat/hooks/use-emoji-picker-theme";
import type {
  UseEmojiPickerLogicOptions,
  UseEmojiPickerLogicReturn
} from "@/types/types-emoji-picker";
import { useEffect, useRef } from "react";

export function UseEmojiPickerLogic(
  isOpen: boolean,
  onClickOutside: () => void,
  options: UseEmojiPickerLogicOptions = {}
): UseEmojiPickerLogicReturn {
  const pickerRef = useRef<HTMLDivElement | null>(null);
  const { triggerRef } = options;
  const { portalElement, position } = useEmojiPickerPosition(isOpen, options);
  const theme = useEmojiPickerTheme();

  useEffect(() => {
    if (!isOpen) {
      return undefined;
    }
    const handleClickOutside = (event: MouseEvent) => {
      const node = pickerRef.current;
      if (!node) {
        return;
      }
      if (!node.contains(event.target as Node)) {
        if (
          triggerRef?.current &&
          triggerRef.current.contains(event.target as Node)
        ) {
          return;
        }
        onClickOutside();
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen, onClickOutside, triggerRef]);

  return { pickerRef, portalElement, position, theme } as const;
}
