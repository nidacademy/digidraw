/**
 * The board editor that is on screen, for Claude's tools (lib/mcp/tools.ts).
 * ArchEditor registers itself once its Excalidraw API is ready and removes
 * itself on unmount; embedded editors (drawings in documents) don't register.
 */
import type { ExcalidrawElement } from '@excalidraw/excalidraw/element/types';
import type { BinaryFileData, ExcalidrawImperativeAPI } from '@excalidraw/excalidraw/types';

export interface EditorHandle {
  boardId: string;
  api: ExcalidrawImperativeAPI;
  /**
   * Adds elements as one undoable step, measured with the loaded fonts, and
   * scrolls to them. `place` (default true) moves them beside the existing content.
   */
  insert: (elements: ExcalidrawElement[], files?: BinaryFileData[], options?: { place?: boolean }) => ExcalidrawElement[];
}

let current: EditorHandle | null = null;
const waiters = new Set<() => void>();

export function registerEditor(handle: EditorHandle): () => void {
  current = handle;
  waiters.forEach(w => w());
  return () => {
    if (current === handle) current = null;
  };
}

export const currentEditor = () => current;

/** The editor of this board, once it is mounted and ready. */
export function waitForEditor(boardId: string, timeoutMs = 20_000): Promise<EditorHandle> {
  if (current?.boardId === boardId) return Promise.resolve(current);
  return new Promise((resolve, reject) => {
    const check = () => {
      if (current?.boardId !== boardId) return;
      clearTimeout(timer);
      waiters.delete(check);
      resolve(current);
    };
    const timer = setTimeout(() => {
      waiters.delete(check);
      reject(new Error('The board did not open in DigiDraw. Check its window, then try again.'));
    }, timeoutMs);
    waiters.add(check);
  });
}
