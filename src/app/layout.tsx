import { DarkModeInitializer } from "@/app/stylesheet/theme/theme-toggle-dark-mode";
import { AuthProvider } from "@/lib";
import { isE2EFastCrypto } from "@/lib/shared/e2e-crypto";
import { E2EEReauthGate } from "@/modules/auth/interface/alert-rem-device-unlock";
import { GrainGradient } from "@paper-design/shaders-react";
import "lite-youtube-embed/src/lite-yt-embed.css";
import type { Metadata } from "next";
import "./globals.css";
import { ThemeBackgroundBlur } from "./stylesheet/theme/theme-background-blur";

export const metadata: Metadata = {
  title: "Kakioki - Simple Messaging",
  description:
    "A lightweight end-to-end encrypted messaging app built by Neuwair to showcase technical skills in backend development"
};

export default function RootLayout({
  children
}: {
  children: React.ReactNode;
}) {
  const showBackgroundShader = !isE2EFastCrypto();

  return (
    <html lang="en" suppressHydrationWarning data-scroll-behavior="smooth">
      <body className="antialiased">
        {showBackgroundShader ? (
          <div className="fixed inset-0 -z-10">
            <GrainGradient
              style={{ width: "100%", height: "100%" }}
              colors={["#ae8619", "#ffffff"]}
              colorBack="#000000"
              softness={1}
              intensity={0.2}
              noise={0.3}
              shape="blob"
              speed={0.5}
              scale={4}
              rotation={175}
            />
          </div>
        ) : null}
        <ThemeBackgroundBlur />
        <DarkModeInitializer />
        <div
          className="dark-mode-background fixed inset-0 -z-10"
          aria-hidden="true"
        />
        <AuthProvider>
          {children}
          <E2EEReauthGate />
        </AuthProvider>
        <div aria-hidden="true" />
      </body>
    </html>
  );
}
