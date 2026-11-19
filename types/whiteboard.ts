import type { ExcalidrawElement } from '@excalidraw/excalidraw/element/types';

/** View settings saved per board (subset of Excalidraw's AppState). */
export interface SavedAppState {
  viewBackgroundColor?: string;
  scrollX?: number;
  scrollY?: number;
  zoom?: number;
  gridModeEnabled?: boolean;
}

export interface WhiteboardProject {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  /** Excalidraw scene elements (non-deleted only). */
  elements: readonly ExcalidrawElement[];
  appState?: SavedAppState;
  isFavorite?: boolean;
  category?: string;
  thumbnailColor?: string;
}

/* ------------------------------------------------------------------ */
/* Legacy (v3) model — only used to migrate boards saved before the    */
/* Excalidraw engine was introduced. See lib/legacyMigration.ts.       */
/* ------------------------------------------------------------------ */

export type LegacyToolType =
  | 'selection' | 'hand' | 'pencil' | 'eraser' | 'rectangle' | 'ellipse' | 'diamond'
  | 'arrow' | 'line' | 'text' | 'sticky' | 'server' | 'db' | 'cloud' | 'client' | 'api' | 'laser';

export interface LegacyWhiteboardElement {
  id: string;
  type: LegacyToolType;
  x: number;
  y: number;
  width: number;
  height: number;
  angle: number;
  strokeColor: string;
  backgroundColor: string;
  fillStyle: 'solid' | 'hachure' | 'cross-hatch' | 'transparent';
  strokeWidth: 'thin' | 'bold' | 'extra-bold';
  strokeStyle: 'solid' | 'dashed' | 'dotted';
  roughness: number;
  opacity: number;
  text?: string;
  fontSize?: number;
  points?: { x: number; y: number }[];
  seed: number;
}

export interface LegacyWhiteboardProject {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  elements: LegacyWhiteboardElement[];
  viewState?: { panX: number; panY: number; zoom: number };
  isFavorite?: boolean;
  category?: string;
  thumbnailColor?: string;
}
