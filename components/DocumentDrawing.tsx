'use client';

/**
 * Drawings inside a document: diagrams, shapes, arrows, templates and AI
 * diagrams, drawn with the board editor.
 *
 *  - `Drawing`: a Tiptap block node. It keeps the Excalidraw elements (to edit
 *    again) and a PNG of them (`src`), which is what the page, print, the .html
 *    download and Word show. Pictures inside a drawing are stored in IndexedDB
 *    by file id, like on boards (and go into backups, lib/boardExport.ts).
 *  - `DrawingView`: the block on the page (double-click or Edit to open it).
 *  - `DrawingEditor`: the board editor full screen (ArchEditor `embedded`).
 *  - `renderDrawing`: elements → PNG data URL.
 */
import React, { useRef, useState } from 'react';
import { Node, NodeViewWrapper, ReactNodeViewRenderer, mergeAttributes, type NodeViewProps } from '@tiptap/react';
import { exportToBlob } from '@excalidraw/excalidraw';
import type { ExcalidrawElement } from '@excalidraw/excalidraw/element/types';
import { Pencil, Shapes } from 'lucide-react';
import ArchEditor, { type SavePayload } from '@/components/ArchEditor';
import { hasDesktopTitleBar } from '@/components/DesktopTitleBar';
import { loadFiles } from '@/lib/storage';
import type { WhiteboardProject } from '@/types/whiteboard';

export interface DrawingAttrs {
  src: string | null;
  elements: ExcalidrawElement[];
  title: string;
  /** Width on the page in CSS px (the PNG is rendered at up to 2×). */
  width: number | null;
}

/** Opens the editor for the drawing at `pos` (set by DocumentEditor). */
export type EditDrawing = (pos: number, attrs: DrawingAttrs) => void;

export const Drawing = Node.create<{ onEdit: EditDrawing | null }>({
  name: 'drawing',
  group: 'block',
  atom: true,
  draggable: true,
  selectable: true,

  addOptions() {
    return { onEdit: null };
  },

  addAttributes() {
    return {
      src: { default: null },
      // Only in the saved JSON: never written into the HTML (download, copy).
      elements: { default: [], rendered: false },
      title: { default: 'Drawing' },
      width: { default: null },
    };
  },

  parseHTML() {
    return [
      {
        tag: 'figure[data-type="drawing"]',
        getAttrs: el => ({ src: (el as HTMLElement).querySelector('img')?.getAttribute('src') ?? null }),
      },
    ];
  },

  renderHTML({ HTMLAttributes, node }) {
    const width = node.attrs.width as number | null;
    return [
      'figure',
      mergeAttributes({ 'data-type': 'drawing', class: 'digidraw-drawing' }),
      ['img', { src: HTMLAttributes.src, alt: node.attrs.title, style: width ? `width:${width}px;max-width:100%` : 'max-width:100%' }],
    ];
  },

  addNodeView() {
    return ReactNodeViewRenderer(DrawingView);
  },
});

function DrawingView({ node, selected, getPos, extension }: NodeViewProps) {
  const attrs = node.attrs as DrawingAttrs;
  const edit = () => {
    const pos = getPos();
    if (typeof pos === 'number') (extension.options as { onEdit: EditDrawing | null }).onEdit?.(pos, attrs);
  };
  return (
    <NodeViewWrapper className="digidraw-drawing-view" data-drag-handle>
      <div
        className={`group relative mx-auto rounded-lg border transition-shadow ${selected ? 'ring-2 ring-brand-500 border-transparent' : 'border-transparent hover:border-[var(--doc-line)]'}`}
        style={{ width: attrs.width ? `min(100%, ${attrs.width}px)` : '100%' }}
        onDoubleClick={edit}
        title="Double-click to edit the drawing"
      >
        {attrs.src ? (
          // eslint-disable-next-line @next/next/no-img-element -- a data URL made in the browser
          <img src={attrs.src} alt={attrs.title} className="block w-full h-auto rounded-lg" draggable={false} />
        ) : (
          <div className="h-40 flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-[var(--doc-line)] text-[var(--doc-muted)] text-sm">
            <Shapes className="w-6 h-6" />
            Empty drawing: double-click to draw
          </div>
        )}
        <button
          type="button"
          contentEditable={false}
          onMouseDown={e => e.preventDefault()}
          onClick={edit}
          className="absolute top-2 right-2 h-8 px-2.5 rounded-lg bg-ink/80 hover:bg-ink text-white text-xs font-semibold inline-flex items-center gap-1.5 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity"
        >
          <Pencil className="w-3.5 h-3.5" /> Edit drawing
        </button>
      </div>
    </NodeViewWrapper>
  );
}

/* --------------------------------- render -------------------------------- */

const MAX_PX = 2400; // longest side of the PNG
const fileIdsOf = (elements: readonly ExcalidrawElement[]) =>
  elements.flatMap(el => (el.type === 'image' && el.fileId && !el.isDeleted ? [el.fileId as string] : []));

/** A PNG (data URL) of the elements, at up to 2× for sharp text, and its width on the page. */
export async function renderDrawing(elements: readonly ExcalidrawElement[]): Promise<{ src: string; width: number } | null> {
  const live = elements.filter(el => !el.isDeleted);
  if (!live.length) return null;
  // Text is measured and drawn with Excalidraw's fonts: wait until they are ready.
  await document.fonts?.ready;
  const files = await loadFiles(fileIdsOf(live));
  let pageWidth = 0;
  const blob: Blob = await exportToBlob({
    elements: live,
    files,
    mimeType: 'image/png',
    exportPadding: 24,
    appState: { exportBackground: true, viewBackgroundColor: '#ffffff', exportWithDarkMode: false },
    getDimensions: (w: number, h: number) => {
      const scale = Math.min(2, MAX_PX / Math.max(w, h));
      pageWidth = Math.round(w);
      return { width: Math.round(w * scale), height: Math.round(h * scale), scale };
    },
  });
  const src = await new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as string);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
  // A page is about 600 px of text wide: wide drawings are shown at the page width.
  return { src, width: Math.max(80, pageWidth) };
}

/* --------------------------------- editor -------------------------------- */

interface EditorProps {
  initial: { elements: ExcalidrawElement[]; title: string };
  /** Open with the AI Diagram dialog or the Templates Library showing. */
  startWith?: 'ai' | 'templates';
  isDarkMode: boolean;
  onToggleDarkMode: () => void;
  /** With the final elements (empty = the drawing was cleared). */
  onDone: (elements: ExcalidrawElement[], title: string) => void;
}

/** The board editor full screen over the document, for one drawing. */
export function DrawingEditor({ initial, startWith, isDarkMode, onToggleDarkMode, onDone }: EditorProps) {
  const latest = useRef({ elements: initial.elements, title: initial.title });
  // A throwaway board: saves go to `latest`, not to the board list.
  const [project] = useState<WhiteboardProject>(() => {
    const now = Date.now();
    return { id: 'doc-drawing', title: initial.title, category: 'Drawing', createdAt: now, updatedAt: now, elements: initial.elements };
  });
  const save = (_id: string, payload: SavePayload) => {
    latest.current.elements = payload.elements;
  };

  return (
    <div
      role="dialog"
      aria-label="Edit drawing"
      className={`fixed inset-x-0 bottom-0 ${hasDesktopTitleBar ? 'top-8' : 'top-0'} z-[150] flex flex-col ${isDarkMode ? 'bg-night' : 'bg-cream'}`}
    >
      <ArchEditor
        project={project}
        isDarkMode={isDarkMode}
        presenting={false}
        focusMode={false}
        onToggleFocus={() => {}}
        sidebarOpen={false}
        onToggleSidebar={() => {}}
        onToggleDarkMode={onToggleDarkMode}
        onSave={save}
        onTitleChange={t => (latest.current.title = t)}
        onBack={() => onDone(latest.current.elements, latest.current.title)}
        onStartPresentation={() => {}}
        onExitPresentation={() => {}}
        embedded={{ startWith, onDone: () => onDone(latest.current.elements, latest.current.title) }}
      />
    </div>
  );
}
