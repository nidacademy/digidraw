import React from 'react';

/**
 * The Skairo mark: a brush-stroke "S" with a spark, on a rounded square in the
 * accent colour (so it follows Settings → Customization). People can replace
 * it with their own logo there. app/icon.svg and build-resources/icon.png are
 * the same drawing in copper (the app icon keeps it).
 */
export const SKAIRO_S = 'M21.2 10.6c-1.2-1.7-3.2-2.6-5.4-2.6-3.1 0-5.4 1.8-5.4 4.2 0 5.6 11.2 3.1 11.2 8.9 0 2.6-2.5 4.5-5.8 4.5-2.5 0-4.6-1-5.8-2.8';

export default function DefaultMark({ size = 32, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" className={className} role="img" aria-label="Skairo">
      <rect width="32" height="32" rx="8.5" fill="var(--color-brand-600, #4463dd)" />
      <path d={SKAIRO_S} fill="none" stroke="#fff" strokeWidth="2.9" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M24.6 4.9l.55 1.45 1.45.55-1.45.55-.55 1.45-.55-1.45-1.45-.55 1.45-.55z" fill="#fff" fillOpacity="0.9" />
    </svg>
  );
}
