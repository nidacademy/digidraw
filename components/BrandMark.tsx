import React from 'react';

/**
 * Nid Academy badge: black disc, orange ring, split "N".
 * A clean vector redraw of public/brand/logo.svg (which is an auto-traced bitmap).
 */
export default function BrandMark({ size = 32, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 600 600"
      className={className}
      role="img"
      aria-label="Nid Academy"
    >
      <circle cx="300" cy="300" r="300" fill="#E07812" />
      <circle cx="300" cy="300" r="268" fill="#0B0B0C" />
      <polygon points="163,143 345,245 345,308 210,232 210,435 163,435" fill="#FFFFFF" />
      <polygon points="388,178 435,178 435,470 255,365 255,305 388,380" fill="#E07812" />
    </svg>
  );
}
