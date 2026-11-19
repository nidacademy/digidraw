import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // The floating Next.js dev badge covered the sidebar's storage note.
  devIndicators: false,
  eslint: {
    ignoreDuringBuilds: true,
  },
  output: 'standalone',
  // The Mac app builds into its own folder so a running `npm run dev` (.next) is not disturbed.
  distDir: process.env.NEXT_DIST_DIR || '.next',
};

export default nextConfig;
