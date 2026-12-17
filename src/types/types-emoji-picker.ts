import type { RefObject } from "react";

export type PickerTheme = "light" | "dark";

type PickerPlacement = "above" | "below";

export interface PickerPosition {
  left: number;
  top: number | null;
  bottom: number | null;
  ready: boolean;
}

export interface UseEmojiPickerLogicOptions {
  placement?: PickerPlacement;
  triggerRef?: RefObject<HTMLElement | null>;
}

export interface UseEmojiPickerLogicReturn {
  pickerRef: RefObject<HTMLDivElement | null>;
  portalElement: HTMLElement | null;
  position: PickerPosition;
  theme: PickerTheme;
}

export interface EmojiPickerProps {
  isOpen: boolean;
  onEmojiSelect: (emoji: { native: string }) => void;
  onClickOutside: () => void;
  placement?: PickerPlacement;
  triggerRef?: RefObject<HTMLElement | null>;
  desktopOnly?: boolean;
}
