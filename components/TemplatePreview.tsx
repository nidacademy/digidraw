'use client';

import React, { useEffect, useRef, useState } from 'react';
import { exportToSvg } from '@excalidraw/excalidraw';
import { templateElements, type BoardTemplate } from '@/lib/templates';

/** Rendered previews, shared by the Templates screen and the editor's library dialog. */
const cache = new Map<string, Promise<string>>();

export function renderPreview(t: BoardTemplate): Promise<string> {
  let p = cache.get(t.title);
  if (!p) {
    p = Promise.resolve()
      // The frame (outline + name) is left out of the picture; its children draw as usual.
      .then(() =>
        templateElements(t)
          .filter(el => el.type !== 'image' && el.type !== 'frame')
          .map(el => ({ ...el, frameId: null })),
      )
      .then(elements =>
        exportToSvg({
          elements,
          appState: {
            exportBackground: false,
            viewBackgroundColor: 'transparent',
          },
          files: null,
          exportPadding: 8,
          skipInliningFonts: true,
        }),
      )
      .then((svg: SVGSVGElement) => {
        svg.removeAttribute('width');
        svg.removeAttribute('height');
        svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
        svg.setAttribute('style', 'width:100%;height:100%');
        return svg.outerHTML;
      });
    // A failed render is retried next time.
    p.catch(() => cache.delete(t.title));
    cache.set(t.title, p);
  }
  return p;
}

/**
 * A template drawn on a white "board" inside a tinted stage, like a screenshot
 * of the board. Rendered only once it scrolls into view. The board stays light
 * in dark mode, so the template colours read as they will on a light canvas.
 */
export default function TemplatePreview({
  template,
  isDarkMode,
  className = '',
}: {
  template: BoardTemplate;
  isDarkMode: boolean;
  className?: string;
}) {
  return (
    <PreviewStage cacheKey={template.title} render={() => renderPreview(template)} isDarkMode={isDarkMode} className={className} sans />
  );
}

/**
 * The stage itself, for any picture rendered as SVG markup: `render` runs once,
 * when the stage first scrolls into view. `sans` draws all text in Nunito, for
 * pictures exported without the canvas fonts.
 */
export function PreviewStage({
  cacheKey,
  render,
  isDarkMode,
  className = '',
  sans = false,
  compact = false,
}: {
  cacheKey: string;
  render: () => Promise<string>;
  isDarkMode: boolean;
  className?: string;
  sans?: boolean;
  /** Smaller margins, for thumbnails. */
  compact?: boolean;
}) {
  const stageRef = useRef<HTMLDivElement>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const renderRef = useRef(render);
  const [state, setState] = useState<'idle' | 'ready' | 'failed'>('idle');

  useEffect(() => {
    renderRef.current = render;
  });

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    let cancelled = false;
    const io = new IntersectionObserver(
      entries => {
        if (!entries.some(e => e.isIntersecting)) return;
        io.disconnect();
        renderRef
          .current()
          .then(html => {
            if (cancelled || !boardRef.current) return;
            boardRef.current.innerHTML = html;
            setState('ready');
          })
          .catch(() => !cancelled && setState('failed'));
      },
      { rootMargin: '200px' },
    );
    io.observe(el);
    return () => {
      cancelled = true;
      io.disconnect();
    };
  }, [cacheKey]);

  return (
    <div ref={stageRef} className={`relative overflow-hidden rounded-xl ${isDarkMode ? 'bg-night-3' : 'bg-cream'} ${className}`}>
      <div
        className={`absolute rounded-lg bg-white shadow-[0_6px_20px_-10px_rgba(0,0,0,0.35)] overflow-hidden ${
          compact ? 'inset-1.5' : 'inset-3 sm:inset-4'
        }`}
      >
        {/* The canvas's own fonts aren't loaded outside the editor: draw their text in a clean sans instead of the browser's serif. DigiDraw's board fonts (Geist, Instrument Serif) are on the page and keep theirs. */}
        <div
          ref={boardRef}
          className={`absolute ${compact ? 'inset-1' : 'inset-2'} ${sans ? "[&_text:not([font-family*='Geist']):not([font-family*='Instrument'])]:[font-family:Nunito,ui-sans-serif,system-ui,sans-serif]" : ''}`}
          aria-hidden
        />
        {state === 'idle' && <div className="absolute inset-0 animate-pulse bg-zinc-100" />}
        {state === 'failed' && (
          <div className="absolute inset-0 flex items-center justify-center text-[12px] text-zinc-400">No preview</div>
        )}
      </div>
    </div>
  );
}
