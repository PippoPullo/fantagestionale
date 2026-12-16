import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { Navigazione } from "@/components/Navigazione";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "FantaBrucone", template: "%s · FantaBrucone" },
  description: "Gestionale della lega FantaBrucone: rose, contratti, stipendi, mercato e bilanci.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#020617" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="it" className="h-full antialiased">
      <body className="flex min-h-full flex-col bg-slate-950 text-slate-100">
        {children}
        <Suspense>
          <Navigazione />
        </Suspense>
      </body>
    </html>
  );
}
