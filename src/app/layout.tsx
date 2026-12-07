import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { MockControls } from "@/dev/MockControls";
import { devToolsOn } from "@/server/settings";
import { LookGate, Toaster } from "@/ui";
import "./globals.css";

export const metadata: Metadata = {
  title: "Gen8r",
  description: "Social posts made from your ideas and photos",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full">
        <LookGate />
        {children}
        {devToolsOn() && (
          <Suspense fallback={null}>
            <MockControls />
          </Suspense>
        )}
        <Toaster position="top-center" />
      </body>
    </html>
  );
}
