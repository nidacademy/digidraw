'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  Circle,
  Diamond,
  Eraser,
  Flashlight,
  Highlighter,
  Lock,
  LockOpen,
  Minus,
  MousePointer2,
  MoveUpRight,
  Pencil,
  Scan,
  Search,
  Square,
  Trash2,
  Undo2,
  Type,
  X,
  Zap,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';

/**
 * Presenter tools: the side rail that slides in from the right on right-click (two-finger
 * click on a trackpad) while presenting. Pick a tool, use it; right-click again to change.
 */

export type PresentTool =
  | 'pointer'
  | 'laser'
  | 'spotlight'
  | 'pen'
  | 'highlighter'
  | 'line'
  | 'arrow'
  | 'rectangle'
  | 'ellipse'
  | 'diamond'
  | 'text'
  | 'eraser';

/** The Excalidraw tool behind each drawing tool (pointer, laser and spotlight are ours). */
export const EXCALIDRAW_TOOL: Partial<Record<PresentTool, 'freedraw' | 'line' | 'arrow' | 'rectangle' | 'ellipse' | 'diamond' | 'text' | 'eraser'>> = {
  pen: 'freedraw',
  highlighter: 'freedraw',
  line: 'line',
  arrow: 'arrow',
  rectangle: 'rectangle',
  ellipse: 'ellipse',
  diamond: 'diamond',
  text: 'text',
  eraser: 'eraser',
};

export const isDrawTool = (t: PresentTool) => !!EXCALIDRAW_TOOL[t];

export type PresentAction = 'zoomIn' | 'zoomOut' | 'zoom100' | 'fit' | 'undo' | 'clear' | 'lock' | 'exit';

/** Ink colours for the drawing tools (the highlighter is always yellow). */
export const INK_COLORS = ['#e03131', '#f08c00', '#1971c2', '#2f9e44', '#1e1e1e', '#ffffff'];

type Item<T> = { id: T; label: string; icon: React.ComponentType<{ className?: string }>; hint?: string };

const POINT: Item<PresentTool>[] = [
  { id: 'pointer', label: 'Pointer', icon: MousePointer2 },
  { id: 'laser', label: 'Laser', icon: Zap, hint: 'L' },
  { id: 'spotlight', label: 'Spotlight', icon: Flashlight, hint: 'scroll to resize' },
];

const DRAW: Item<PresentTool>[] = [
  { id: 'pen', label: 'Pen', icon: Pencil },
  { id: 'highlighter', label: 'Highlighter', icon: Highlighter },
  { id: 'line', label: 'Line', icon: Minus },
  { id: 'arrow', label: 'Arrow', icon: MoveUpRight },
  { id: 'rectangle', label: 'Rectangle', icon: Square },
  { id: 'ellipse', label: 'Ellipse', icon: Circle },
  { id: 'diamond', label: 'Diamond', icon: Diamond },
  { id: 'text', label: 'Text', icon: Type },
  { id: 'eraser', label: 'Eraser', icon: Eraser },
];

const VIEW: Item<PresentAction>[] = [
  { id: 'zoomIn', label: 'Zoom in', icon: ZoomIn },
  { id: 'zoomOut', label: 'Zoom out', icon: ZoomOut },
  { id: 'zoom100', label: '100%', icon: Search, hint: 'slide centred' },
  { id: 'fit', label: 'Fit slide', icon: Scan },
];

export default function PresentToolsMenu({
  tool,
  ink,
  viewLocked,
  hasDrawings,
  isDarkMode,
  onTool,
  onInk,
  onAction,
  onClose,
}: {
  tool: PresentTool;
  ink: string;
  viewLocked: boolean;
  hasDrawings: boolean;
  isDarkMode: boolean;
  onTool: (t: PresentTool) => void;
  onInk: (c: string) => void;
  /** Zoom, Undo, Clear and Lock keep the rail open; Exit closes everything. */
  onAction: (a: PresentAction) => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [tip, setTip] = useState<{ label: string; hint?: string; top: number } | null>(null);
  const [inkOpen, setInkOpen] = useState<number | null>(null);

  // Close on a click outside the rail, or Esc.
  useEffect(() => {
    const down = (e: PointerEvent) => {
      if (e.button === 2) return; // right-click toggles it (handled by the editor)
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('pointerdown', down, true);
    window.addEventListener('keydown', key, true);
    return () => {
      window.removeEventListener('pointerdown', down, true);
      window.removeEventListener('keydown', key, true);
    };
  }, [onClose]);

  const c = isDarkMode
    ? {
        rail: 'bg-night-2/95 border-night-line',
        btn: 'text-zinc-300 hover:bg-night-3 hover:text-white',
        line: 'bg-night-line',
        tip: 'bg-night-3 text-zinc-100 border-night-line',
        muted: 'text-zinc-400',
        ring: 'border-night-line',
      }
    : {
        rail: 'bg-paper/95 border-sand-line',
        btn: 'text-ink-soft hover:bg-cream hover:text-ink',
        line: 'bg-sand-line',
        tip: 'bg-ink text-cream border-ink',
        muted: 'text-cream/60',
        ring: 'border-sand-line',
      };

  // Tooltip next to the rail (outside the scroll area, so it is never clipped).
  const hover = (label: string, hint?: string) => ({
    onMouseEnter: (e: React.MouseEvent<HTMLElement>) => {
      const box = ref.current?.getBoundingClientRect();
      const r = e.currentTarget.getBoundingClientRect();
      if (box) setTip({ label, hint, top: r.top - box.top + r.height / 2 });
    },
    onMouseLeave: () => setTip(null),
    'aria-label': label,
  });

  const btn = (active: boolean, danger = false) =>
    `shrink-0 w-9 h-9 flex items-center justify-center rounded-lg transition-colors disabled:opacity-30 disabled:pointer-events-none ${
      active ? 'bg-brand-600 text-white shadow-sm' : `${c.btn} ${danger ? 'hover:!bg-red-600 hover:!text-white' : ''}`
    }`;
  const sep = <div className={`shrink-0 h-px w-6 my-1 ${c.line}`} />;
  const inkShown = tool === 'highlighter' ? '#ffd43b' : ink;

  return (
    <div
      ref={ref}
      data-present-menu
      role="toolbar"
      aria-orientation="vertical"
      aria-label="Presenter tools"
      onContextMenu={e => e.preventDefault()}
      className="ad-present-rail absolute right-3 top-[calc(50%-36px)] -translate-y-1/2 z-[70] select-none"
    >
      <div
        className={`flex flex-col items-center gap-0.5 p-1 rounded-2xl border shadow-2xl backdrop-blur overflow-y-auto max-h-[calc(100vh-170px)] [scrollbar-width:none] ${c.rail}`}
        onScroll={() => setTip(null)}
      >
        {POINT.map(({ id, label, icon: Icon, hint }) => (
          <button key={id} aria-pressed={tool === id} onClick={() => onTool(id)} className={btn(tool === id)} {...hover(label, hint)}>
            <Icon className="w-[17px] h-[17px]" />
          </button>
        ))}
        {sep}
        {DRAW.map(({ id, label, icon: Icon }) => (
          <button key={id} aria-pressed={tool === id} onClick={() => onTool(id)} className={btn(tool === id)} {...hover(label)}>
            <Icon className="w-[17px] h-[17px]" />
          </button>
        ))}
        <button
          onClick={e => {
            const box = ref.current?.getBoundingClientRect();
            const r = e.currentTarget.getBoundingClientRect();
            setTip(null);
            setInkOpen(v => (v === null && box ? r.top - box.top + r.height / 2 : null));
          }}
          aria-expanded={inkOpen !== null}
          className={btn(false)}
          {...hover('Ink colour')}
        >
          <span className={`w-[18px] h-[18px] rounded-full border-2 ${c.ring}`} style={{ background: inkShown }} />
        </button>
        {sep}
        {VIEW.map(({ id, label, icon: Icon, hint }) => (
          <button key={id} onClick={() => onAction(id)} className={btn(false)} {...hover(label, hint)}>
            <Icon className="w-[17px] h-[17px]" />
          </button>
        ))}
        {sep}
        <button onClick={() => onAction('undo')} disabled={!hasDrawings} className={btn(false)} {...hover('Undo drawing', '⌘Z')}>
          <Undo2 className="w-[17px] h-[17px]" />
        </button>
        <button onClick={() => onAction('clear')} disabled={!hasDrawings} className={btn(false)} {...hover('Clear drawings', 'C')}>
          <Trash2 className="w-[17px] h-[17px]" />
        </button>
        <button onClick={() => onAction('lock')} aria-pressed={viewLocked} className={btn(viewLocked)} {...hover(viewLocked ? 'Unlock view' : 'Lock view')}>
          {viewLocked ? <Lock className="w-[17px] h-[17px]" /> : <LockOpen className="w-[17px] h-[17px]" />}
        </button>
        <button onClick={() => onAction('exit')} className={btn(false, true)} {...hover('Exit presentation', 'Esc')}>
          <X className="w-[17px] h-[17px]" />
        </button>
      </div>

      {tip && inkOpen === null && (
        <div
          role="tooltip"
          className={`pointer-events-none absolute right-full mr-2 -translate-y-1/2 whitespace-nowrap px-2 py-1 rounded-md border text-[11.5px] font-semibold shadow-lg ${c.tip}`}
          style={{ top: tip.top }}
        >
          {tip.label}
          {tip.hint && <span className={`ml-1.5 font-mono text-[10px] font-normal ${c.muted}`}>{tip.hint}</span>}
        </div>
      )}

      {inkOpen !== null && (
        <div
          className={`absolute right-full mr-2 -translate-y-1/2 flex items-center gap-1.5 p-1.5 rounded-xl border shadow-2xl backdrop-blur ${c.rail}`}
          style={{ top: inkOpen }}
        >
          {INK_COLORS.map(col => (
            <button
              key={col}
              title={col}
              aria-label={`Ink colour ${col}`}
              aria-pressed={ink === col}
              onClick={() => {
                setInkOpen(null);
                onInk(col);
              }}
              className={`w-6 h-6 rounded-full border-2 transition-transform ${ink === col ? 'border-brand-500 scale-110' : `${c.ring} hover:scale-110`}`}
              style={{ background: col }}
            />
          ))}
        </div>
      )}
    </div>
  );
}
