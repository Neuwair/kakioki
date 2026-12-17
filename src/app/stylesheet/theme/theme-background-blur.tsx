"use client";

import { usePathname } from "next/navigation";

export function ThemeBackgroundBlur({
  forceShow = false
}: { forceShow?: boolean } = {}) {
  const pathname = usePathname();
  const isChatPage = pathname === "/chat";

  if (!forceShow && !isChatPage) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 -z-10 bg-yellow-950/40 backdrop-blur-lg"
      aria-hidden="true"
    />
  );
}
