'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { GripVertical } from 'lucide-react';

/**
 * Lets the user drag Excalidraw's main shapes toolbar anywhere on the canvas.
 *
 * Excalidraw has no API for this, so we move its `.App-toolbar` element with a
 * CSS transform driven by the `--tb-x` / `--tb-y` variables on the editor
 * wrapper (see `.archdraw-editor .App-toolbar` in globals.css), and render our
 * own grip next to it. The offset is remembered per browser.
 */

const STORAGE_KEY = 'archdraw_toolbar_offset_v1';
const MARGIN = 8;
const GRIP_W = 22;

type Offset = { x: number; y: number };

function readOffset(): Offset {
  try {
    const v = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if (v && Number.isFinite(v.x) && Number.isFinite(v.y)) return v;
  } catch {
    /* ignore */
  }
  return { x: 0, y: 0 };
}

function writeOffset(o: Offset) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(o));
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
  const offset = useRef<Offset>(readOffset());
  const drag = useRef<{ startX: number; startY: number; from: Offset } | null>(null);
  const [grip, setGrip] = useState<{ left: number; top: number; height: number } | null>(null);
  const [dragging, setDragging] = useState(false);

  const getToolbar = useCallback(
    () => containerRef.current?.querySelector<HTMLElement>('.App-menu_top .App-toolbar') ?? null,
    [containerRef],
  );

  /** Keep the toolbar fully inside the canvas area. */
  const clamp = useCallback(
    (o: Offset): Offset => {
      const container = containerRef.current;
      const tb = getToolbar();
      if (!container || !tb) return o;
      const c = container.getBoundingClientRect();
      const r = tb.getBoundingClientRect();
      // Toolbar position without any offset applied.
      const left = r.left - offset.current.x - c.left;
      const top = r.top - offset.current.y - c.top;
      const minX = MARGIN + GRIP_W - left;
      const maxX = c.width - MARGIN - (left + r.width);
      const minY = MARGIN - top;
      const maxY = c.height - MARGIN - (top + r.height);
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
    },
    [containerRef],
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
        if (getToolbar()) apply(clamp(offset.current));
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
    writeOffset(offset.current);
  };

  const reset = () => {
    apply({ x: 0, y: 0 });
    writeOffset({ x: 0, y: 0 });
    requestAnimationFrame(syncGrip);
  };

  if (!grip) return null;

  return (
    <div
      role="button"
      aria-label="Move toolbar"
      title="Drag to move the toolbar · double-click to reset"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onDoubleClick={reset}
      className={`absolute z-[5] flex items-center justify-center rounded-lg touch-none select-none transition-colors ${
        dragging ? 'cursor-grabbing' : 'cursor-grab'
      } ${
        isDarkMode
          ? 'bg-[#232329] text-zinc-400 hover:text-zinc-100 shadow-[0_0_0_1px_#2e2d39]'
          : 'bg-white text-zinc-400 hover:text-zinc-700 shadow-[0_0_0_1px_#e9ecef,0_1px_3px_rgba(0,0,0,0.08)]'
      }`}
      style={{ left: grip.left, top: grip.top, width: GRIP_W, height: grip.height }}
    >
      <GripVertical className="w-3.5 h-3.5" />
    </div>
  );
}
