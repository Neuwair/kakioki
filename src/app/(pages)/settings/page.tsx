"use client";

import {
  AuthPageLoading,
  useAuthPageGate
} from "@/modules/auth/components/auth-page-gate";
import UserSettings from "@/modules/settings/layout/settings-layout";

export default function SettingsPage() {
  const { isAuthenticated, isLoading, router } = useAuthPageGate();

  if (isLoading) {
    return <AuthPageLoading />;
  }

  if (!isAuthenticated) {
    return null;
  }

  return (
    <div className="h-screen overflow-hidden">
      <UserSettings onBack={() => router.push("/chat")} />
    </div>
  );
}
