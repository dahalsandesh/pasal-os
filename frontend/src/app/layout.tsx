import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "PasalOS — Retail, Pharmacy & Cafe ERP + POS",
  description: "Barcode-first POS, Pharmacy FEFO inventory, and Khata ERP for Nepal.",
  manifest: "/manifest.json",
};

export const viewport: Viewport = {
  themeColor: "#10b981",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#0f1115] text-[#eef2f7] antialiased">{children}</body>
    </html>
  );
}
