/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Allow remote candidate thumbnails (Openverse / SerpApi hosts are arbitrary).
  images: {
    remotePatterns: [{ protocol: "https", hostname: "**" }],
    unoptimized: true,
  },
  // sharp & bullmq are server-only native/runtime deps (Next 14 key).
  experimental: {
    serverComponentsExternalPackages: ["sharp", "bullmq", "ioredis", "archiver"],
  },
};

export default nextConfig;
