'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { GripVertical } from 'lucide-react';

/**
 * Lets the user drag Excalidraw's main shapes toolbar anywhere on the canvas.
 *
 * Excalidraw has no API for this, so we move its `.App-toolbar` element with a
 * CSS transform driven by the `--tb-x` / `--tb-y` variables on the editor
 * wrapper (see `.digidraw-editor .App-toolbar` in globals.css), and render our
 * own grip next to it. The offset is remembered per browser.
 *
 * Until the user moves it, the toolbar is docked at the bottom centre of the
 * canvas (`docked`); double-clicking the grip docks it again. In the lower half
 * the wrapper gets `data-tb-low`, so the toolbar's dropdowns open upwards.
 */

// v2: the default moved from Excalidraw's top position to the bottom dock.
const STORAGE_KEY = 'skairo_toolbar_offset_v2';
const MARGIN = 8;
/** Extra space between the docked toolbar and the bottom edge. */
const DOCK_GAP = 8;
const GRIP_W = 22;

type Offset = { x: number; y: number };

/** null = docked at the bottom centre. */
function readOffset(): Offset | null {
  try {
    const v = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if (v && Number.isFinite(v.x) && Number.isFinite(v.y)) return v;
  } catch {
    /* ignore */
  }
  return null;
}

function writeOffset(o: Offset | null) {
  try {
    if (o) localStorage.setItem(STORAGE_KEY, JSON.stringify(o));
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* ignore */
  }
}

interface Props {
  containerRef: React.RefObject<HTMLDivElement | null>;
  isDarkMode: boolean;
  disabled?: boolean;
}

export default function ToolbarDragHandle({ containerRef, isDarkMode, disabled }: Props) {
  const saved = useRef<Offset | null>(readOffset());
  // The offset currently applied (what the CSS variables hold).
  const offset = useRef<Offset>({ x: 0, y: 0 });
  const drag = useRef<{ startX: number; startY: number; from: Offset } | null>(null);
  const [grip, setGrip] = useState<{ left: number; top: number; height: number } | null>(null);
  const [dragging, setDragging] = useState(false);

  const getToolbar = useCallback(
    () => containerRef.current?.querySelector<HTMLElement>('.App-menu_top .App-toolbar') ?? null,
    [containerRef],
  );

  /** Keep the toolbar fully inside the canvas area. `null` docks it at the bottom centre. */
  const clamp = useCallback(
    (o: Offset | null): Offset => {
      const container = containerRef.current;
      const tb = getToolbar();
      if (!container || !tb) return o ?? offset.current;
      const c = container.getBoundingClientRect();
      const r = tb.getBoundingClientRect();
      // Toolbar position without any offset applied.
      const left = r.left - offset.current.x - c.left;
      const top = r.top - offset.current.y - c.top;
      const minX = MARGIN + GRIP_W - left;
      const maxX = c.width - MARGIN - (left + r.width);
      const minY = MARGIN - top;
      const maxY = c.height - MARGIN - (top + r.height);
      if (!o) return { x: 0, y: Math.round(Math.max(minY, maxY - DOCK_GAP)) };
      return {
        x: Math.round(Math.min(Math.max(o.x, minX), Math.max(minX, maxX))),
        y: Math.round(Math.min(Math.max(o.y, minY), Math.max(minY, maxY))),
      };
    },
    [containerRef, getToolbar],
  );

  const apply = useCallback(
    (o: Offset) => {
      offset.current = o;
      const container = containerRef.current;
      if (!container) return;
      container.style.setProperty('--tb-x', `${o.x}px`);
      container.style.setProperty('--tb-y', `${o.y}px`);
      const tb = getToolbar();
      if (tb) {
        const c = container.getBoundingClientRect();
        const r = tb.getBoundingClientRect();
        container.toggleAttribute('data-tb-low', r.top + r.height / 2 - c.top > c.height / 2);
      }
    },
    [containerRef, getToolbar],
  );

  /** Place the grip just left of the toolbar (or hide it if there's no toolbar). */
  const syncGrip = useCallback(() => {
    const container = containerRef.current;
    const tb = getToolbar();
    if (!container || !tb || disabled) {
      setGrip(null);
      return;
    }
    const c = container.getBoundingClientRect();
    const r = tb.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) {
      setGrip(null);
      return;
    }
    // The toolbar's own height (without the hint line underneath).
    const height = Math.min(r.height, 44);
    setGrip(prev => {
      const next = { left: Math.round(r.left - c.left - GRIP_W - 2), top: Math.round(r.top - c.top), height };
      return prev && prev.left === next.left && prev.top === next.top && prev.height === next.height ? prev : next;
    });
  }, [containerRef, getToolbar, disabled]);

  // Apply the saved offset once the toolbar exists, and keep the grip in sync
  // with Excalidraw's UI (it re-renders, hides in some modes, and the window resizes).
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    let frame = 0;
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (getToolbar()) apply(clamp(saved.current));
        syncGrip();
      });
    };
    schedule();
    const mo = new MutationObserver(schedule);
    mo.observe(container, { childList: true, subtree: true });
    const ro = new ResizeObserver(schedule);
    ro.observe(container);
    return () => {
      cancelAnimationFrame(frame);
      mo.disconnect();
      ro.disconnect();
    };
  }, [containerRef, getToolbar, apply, clamp, syncGrip]);

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    drag.current = { startX: e.clientX, startY: e.clientY, from: offset.current };
    setDragging(true);
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!drag.current) return;
    const { startX, startY, from } = drag.current;
    apply(clamp({ x: from.x + e.clientX - startX, y: from.y + e.clientY - startY }));
    syncGrip();
  };

  const endDrag = () => {
    if (!drag.current) return;
    drag.current = null;
    setDragging(false);
    saved.current = offset.current;
    writeOffset(saved.current);
  };

  const reset = () => {
    saved.current = null;
    writeOffset(null);
    apply(clamp(null));
    requestAnimationFrame(syncGrip);
  };

  if (!grip) return null;

  return (
    <div
      role="button"
      aria-label="Move toolbar"
      title="Drag to move the toolbar · double-click to dock it at the bottom"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onDoubleClick={reset}
      className={`absolute z-[5] flex items-center justify-center rounded-2xl touch-none select-none transition-colors ${
        dragging ? 'cursor-grabbing' : 'cursor-grab'
      } ${
        isDarkMode
          ? 'bg-night-2 text-zinc-500 hover:text-brand-400 border border-night-line shadow-lg'
          : 'bg-paper text-ink-soft hover:text-brand-600 border border-sand-line shadow-md'
      }`}
      style={{ left: grip.left, top: grip.top, width: GRIP_W, height: grip.height }}
    >
      <GripVertical className="w-3.5 h-3.5" />
    </div>
  );
}
