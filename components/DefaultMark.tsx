import React from 'react';

/** The DigiDraw mark (public/brand/digidraw; the traced originals are in build-resources/digidraw-source). */
export const DIGIDRAW_MARK = '/brand/digidraw/mark.svg';

/**
 * The DigiDraw mark: the "D" with a pen, on a transparent background, in its own
 * colours (it does not follow the accent). app/icon.png, app/apple-icon.png and
 * build-resources/icon.png are made from the same file.
 */
export default function DefaultMark({ size = 32, className = '' }: { size?: number; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- a local SVG, nothing to optimise
    <img
      src={DIGIDRAW_MARK}
      alt="DigiDraw"
      width={size}
      height={size}
      draggable={false}
      className={`object-contain select-none ${className}`}
      style={{ width: size, height: size }}
    />
  );
}

/**
 * The full logo: the mark and "DigiDraw" set as real text (Archivo extra-bold), so it
 * stays sharp at any size. "Digi" is ink (white in dark mode), "Draw" the logo's purple;
 * these are the logo's own colours, not the accent.
 */
export function DigiDrawLogo({ height = 32, isDarkMode, className = '' }: { height?: number; isDarkMode: boolean; className?: string }) {
  return (
    <span className={`inline-flex items-center select-none ${className}`} style={{ height, gap: Math.round(height * 0.22) }} dir="ltr">
      <DefaultMark size={height} />
      <span
        className="font-extrabold leading-none"
        style={{ fontFamily: 'var(--font-archivo), var(--font-sans), sans-serif', fontSize: Math.round(height * 0.66), letterSpacing: '-0.02em' }}
      >
        <span style={{ color: isDarkMode ? '#f4f5fb' : '#16142b' }}>Digi</span>
        <span style={{ color: isDarkMode ? '#8b78ff' : '#5b3bfb' }}>Draw</span>
      </span>
    </span>
  );
}
