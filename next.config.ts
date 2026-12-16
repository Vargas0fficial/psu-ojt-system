import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Lets other devices on your Wi-Fi (e.g. your phone, the kiosk tablet) open the
  // dev server through this PC's IP address. Only affects `npm run dev`.
  // If your PC's IP changes, update it here.
  allowedDevOrigins: ["192.168.100.117"],
  experimental: {
    // lucide-react ships a large barrel file; without this, Next.js dev
    // mode (Turbopack/webpack) can end up compiling/re-resolving far more
    // of the icon package than a page actually uses, which is the biggest
    // single cause of slow first-load/recompile times in dev.
    optimizePackageImports: ["lucide-react"],
  },
};

export default nextConfig;
