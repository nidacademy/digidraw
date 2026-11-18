export type ToolType =
  | 'selection'
  | 'hand'
  | 'pencil'
  | 'eraser'
  | 'rectangle'
  | 'ellipse'
  | 'diamond'
  | 'arrow'
  | 'line'
  | 'text'
  | 'sticky'
  | 'server'
  | 'db'
  | 'cloud'
  | 'client'
  | 'api'
  | 'laser';

export type FillStyle = 'solid' | 'hachure' | 'cross-hatch' | 'transparent';
export type StrokeWidth = 'thin' | 'bold' | 'extra-bold';
export type StrokeStyle = 'solid' | 'dashed' | 'dotted';
export type FontFamily = 'hand' | 'normal' | 'monospace' | 'serif';

export interface Point {
  x: number;
  y: number;
  pressure?: number;
}

export interface WhiteboardElement {
  id: string;
  type: ToolType;
  x: number;
  y: number;
  width: number;
  height: number;
  angle: number; // in radians
  strokeColor: string;
  backgroundColor: string;
  fillStyle: FillStyle;
  strokeWidth: StrokeWidth;
  strokeStyle: StrokeStyle;
  roughness: number; // 0 for clean, 1 for hand-drawn
  opacity: number; // 0 to 100
  text?: string;
  fontSize?: number;
  fontFamily?: FontFamily;
  points?: Point[]; // For pencil, lines, arrows
  seed: number;
  groupIds?: string[];
  locked?: boolean;
}

export interface WhiteboardProject {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  elements: WhiteboardElement[];
  viewState: {
    panX: number;
    panY: number;
    zoom: number;
  };
  isFavorite?: boolean;
  category?: string;
  thumbnailColor?: string;
}

export interface Camera {
  x: number;
  y: number;
  zoom: number;
}
