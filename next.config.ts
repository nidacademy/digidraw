import type { NextConfig } from 'next';
import { version } from './package.json';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Shown in Settings → About (lib/credits.ts).
  env: { NEXT_PUBLIC_APP_VERSION: version },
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
