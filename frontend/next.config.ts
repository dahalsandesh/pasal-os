import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Use static CDN export for Cloudflare Pages (`BUILD_TARGET=cloudflare`) and
  // lightweight Node standalone bundle inside Docker containers.
  output: process.env.BUILD_TARGET === "cloudflare" ? "export" : "standalone",
  images: { unoptimized: true },
};

export default nextConfig;
