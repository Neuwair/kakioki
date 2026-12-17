"use client";

import { useAuth } from "@/modules/auth/context/auth-provider";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

export function useAuthPageGate() {
  const { isAuthenticated, isLoading, isLoggingOut } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!isAuthenticated && !isLoading && !isLoggingOut) {
      router.push("/");
    }
  }, [isAuthenticated, isLoading, isLoggingOut, router]);

  return { isAuthenticated, isLoading, router };
}

export function AuthPageLoading() {
  return (
    <div className="flex min-h-screen items-center justify-center">
      <span className="h-10 w-10 animate-spin rounded-full border-2 border-white/70 border-t-transparent" />
    </div>
  );
}
