'use client';

import React, { useEffect, useRef, useState } from 'react';
import type { ExcalidrawImperativeAPI } from '@excalidraw/excalidraw/types';

/**
 * Slide show: while presenting, everything outside the current slide (frame) is
 * covered in the board's background colour, so only one slide shows at a time,
 * like a slide program, whatever is drawn around it. The hole follows the frame
 * when the view pans or zooms; it lets every pointer event through.
 */
export default function SlideMask({ api, frameId }: { api: ExcalidrawImperativeAPI; frameId: string }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [hole, setHole] = useState<{ x: number; y: number; w: number; h: number; color: string; filter: string } | null>(null);

  useEffect(() => {
    const update = () => {
      const box = boxRef.current;
      const frame = api.getSceneElements().find(e => e.id === frameId);
      if (!box || !frame) return setHole(null);
      const s = api.getAppState();
      const z = s.zoom.value;
      const r = box.getBoundingClientRect();
      // Dark mode draws the canvas through a filter; draw the cover through the same one.
      const canvas = document.querySelector('.digidraw-editor .excalidraw');
      const filter = s.theme === 'dark' && canvas ? getComputedStyle(canvas).getPropertyValue('--theme-filter').trim() : '';
      const next = {
        x: s.offsetLeft - r.left + (frame.x + s.scrollX) * z,
        y: s.offsetTop - r.top + (frame.y + s.scrollY) * z,
        w: frame.width * z,
        h: frame.height * z,
        color: s.viewBackgroundColor || '#ffffff',
        filter,
      };
      setHole(h =>
        h && Math.abs(h.x - next.x) < 0.5 && Math.abs(h.y - next.y) < 0.5 && Math.abs(h.w - next.w) < 0.5 && h.color === next.color && h.filter === next.filter
          ? h
          : next,
      );
    };
    update();
    const off = api.onChange(update);
    window.addEventListener('resize', update);
    return () => {
      off();
      window.removeEventListener('resize', update);
    };
  }, [api, frameId]);

  return (
    <div ref={boxRef} aria-hidden className="absolute inset-0 z-[5] overflow-hidden pointer-events-none" style={{ filter: hole?.filter || undefined }}>
      {hole && (
        <div
          className="absolute"
          style={{ left: hole.x, top: hole.y, width: hole.w, height: hole.h, boxShadow: `0 0 0 100000px ${hole.color}` }}
        />
      )}
    </div>
  );
}
