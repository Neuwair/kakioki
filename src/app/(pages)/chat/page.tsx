"use client";

import {
  AuthPageLoading,
  useAuthPageGate
} from "@/modules/auth/components/auth-page-gate";
import dynamic from "next/dynamic";
import { Suspense } from "react";
const ChatLayout = dynamic(
  () =>
    import("@/modules/chat/layout/chat-layout").then((mod) => mod.ChatLayout),
  { ssr: false }
);

export default function ChatPage() {
  const { isAuthenticated, isLoading } = useAuthPageGate();

  if (isLoading) {
    return <AuthPageLoading />;
  }

  return (
    <div className="h-screen overflow-hidden">
      {isAuthenticated && (
        <Suspense fallback={<AuthPageLoading />}>
          <ChatLayout />
        </Suspense>
      )}
    </div>
  );
}
