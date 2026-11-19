'use client';

import React from 'react';
import DefaultMark from '@/components/DefaultMark';
import { useAppearance } from '@/lib/appearance';

/** The app logo: the one uploaded in Settings → Customization, or the neutral default mark. */
export default function AppLogo({ size, className = '' }: { size: number; className?: string }) {
  const { logo, appName } = useAppearance();
  if (!logo) return <DefaultMark size={size} className={className} />;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- a local data URL, nothing to optimise
    <img src={logo} alt={appName} width={size} height={size} className={`object-contain ${className}`} style={{ width: size, height: size }} />
  );
}
