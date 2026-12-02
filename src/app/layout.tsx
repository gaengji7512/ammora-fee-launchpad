import type { ReactNode } from "react";
import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Providers } from "@/components/providers";

export const metadata: Metadata = {
  title: "Splitpad — Fee-split launchpad on Ammora",
  description:
    "Launch a token, set a Creator/Partner fee split, and route trading fees into an immutable multi-wallet vault on GIWA Sepolia. Built with @ammora-protocol/sdk 0.3.9.",
  applicationName: "Splitpad",
  other: { "ammora-sdk": "0.3.9", "ammora-chain": "91342" },
};

export const viewport: Viewport = {
  themeColor: "#07080d",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-dvh antialiased">
        <Providers>{children as ReactNode}</Providers>
      </body>
    </html>
  );
}
