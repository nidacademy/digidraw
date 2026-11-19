'use client';

import React, { useEffect, useRef, useState } from 'react';
import { exportToSvg } from '@excalidraw/excalidraw';
import type { WhiteboardProject } from '@/types/whiteboard';

interface BoardThumbnailProps {
  project: WhiteboardProject;
  isDarkMode: boolean;
  className?: string;
}

/** Small read-only preview of a board, rendered with Excalidraw's SVG exporter. */
export default function BoardThumbnail({ project, isDarkMode, className = '' }: BoardThumbnailProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  const visibleCount = project.elements.filter(el => !el.isDeleted && el.type !== 'image').length;
  const empty = visibleCount === 0 || failed;

  useEffect(() => {
    let cancelled = false;
    const elements = project.elements.filter(el => !el.isDeleted && el.type !== 'image');
    if (!elements.length) {
      if (ref.current) ref.current.innerHTML = '';
      return;
    }
    exportToSvg({
      elements,
      appState: { exportBackground: false, viewBackgroundColor: 'transparent' },
      files: null,
      exportPadding: 16,
      skipInliningFonts: true,
    })
      .then((svg: SVGSVGElement) => {
        if (cancelled || !ref.current) return;
        svg.removeAttribute('width');
        svg.removeAttribute('height');
        svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
        svg.style.width = '100%';
        svg.style.height = '100%';
        ref.current.replaceChildren(svg);
      })
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
    // Re-render only when the board content changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project.id, project.updatedAt]);

  return (
    <div
      className={`relative w-full h-36 rounded-xl overflow-hidden border ${
        isDarkMode ? 'bg-night border-night-line' : 'bg-cream/60 border-sand-line/70'
      } ${className}`}
    >
      <div
        ref={ref}
        className="absolute inset-2"
        // Same trick Excalidraw uses for its dark theme, so colours stay readable.
        style={isDarkMode ? { filter: 'invert(93%) hue-rotate(180deg)' } : undefined}
      />
      {empty && (
        <div className="absolute inset-0 flex items-center justify-center text-[11px] text-zinc-400">
          Empty board
        </div>
      )}
    </div>
  );
}
