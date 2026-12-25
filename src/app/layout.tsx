import type { Metadata, Viewport } from "next";
import "./globals.css";
import { AppProvider } from "@/lib/store";

export const metadata: Metadata = {
  title: "MotoLog — Bike Tracker, Accessories & Routes",
  description:
    "Track fuel, mileage, service costs & reminders, compare with same-bike owners, explore problem-solving accessories, and record motorcycle routes.",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "MotoLog",
  },
};

export const viewport: Viewport = {
  themeColor: "#0B0D11",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#0B0D11] text-zinc-100 font-sans selection:bg-orange-500/30 selection:text-orange-100">
        <AppProvider>{children}</AppProvider>
      </body>
    </html>
  );
}
