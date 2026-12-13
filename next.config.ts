import type { NextConfig } from "next";

// On Vercel, a missing BACKEND_URL would silently proxy to localhost and every API call would fail.
if (process.env.VERCEL && !process.env.BACKEND_URL) {
  throw new Error("BACKEND_URL is not set. Add your backend's URL (e.g. https://pitchlens-api.vercel.app) in Vercel's environment variables.");
}

const backendUrl = (process.env.BACKEND_URL ?? "http://localhost:8000").replace(/\/+$/, "");

const nextConfig: NextConfig = {
  // Lets phones on the same Wi-Fi use the dev server via this computer's IP (e.g. "192.168.1.20"),
  // so players can scan session QR codes while testing locally.
  allowedDevOrigins: (process.env.ALLOWED_DEV_ORIGINS ?? "").split(",").map((s) => s.trim()).filter(Boolean),
  // Proxy /api/* to the backend so the browser sees one origin: the auth cookie is first-party
  // and src/proxy.ts can read it for route protection.
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${backendUrl}/:path*` }];
  },
};

export default nextConfig;
