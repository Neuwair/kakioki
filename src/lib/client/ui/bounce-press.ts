"use client";

import type { KeyboardEvent, PointerEvent } from "react";

const BOUNCE_PRESS_CLASS = "bounce-press-btn";

const cleanupByElement = new WeakMap<HTMLElement, EventListener>();

function prefersReducedMotion(): boolean {
  try {
    return (
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
  } catch {
    return false;
  }
}

function restartBouncePress(element: HTMLElement | null): void {
  if (!element || prefersReducedMotion()) {
    return;
  }

  const previousCleanup = cleanupByElement.get(element);
  if (previousCleanup) {
    element.removeEventListener("animationend", previousCleanup);
  }

  const cleanup: EventListener = (animationEvent) => {
    if (animationEvent.target !== element) {
      return;
    }
    element.removeEventListener("animationend", cleanup);
    cleanupByElement.delete(element);
    element.classList.remove(BOUNCE_PRESS_CLASS);
  };
  cleanupByElement.set(element, cleanup);

  element.classList.remove(BOUNCE_PRESS_CLASS);
  void element.offsetWidth;
  element.classList.add(BOUNCE_PRESS_CLASS);
  element.addEventListener("animationend", cleanup);
}

export function handleBouncePressPointerDown(
  event: PointerEvent<HTMLElement>
): void {
  restartBouncePress(event.currentTarget);
}

export function handleBouncePressKeyDown(
  event: KeyboardEvent<HTMLElement>
): void {
  if (event.repeat) {
    return;
  }

  if (event.key !== "Enter" && event.key !== " " && event.key !== "Spacebar") {
    return;
  }

  restartBouncePress(event.currentTarget);
}
