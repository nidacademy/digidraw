/**
 * Text styles for the format panel: Word-like presets (Title, Heading…), the
 * user's own saved styles, the format painter's copied format, and the default
 * look that "Clear formatting" returns to.
 *
 * A preset keeps the text's font and sets size, bold / italic (where the font
 * has them) and colour. A saved style or a copied format is exact: font (with
 * its bold / italic), size, colour, alignment, line spacing and highlight.
 */
import { FONT_FAMILY } from '@excalidraw/excalidraw';

export interface StylePreset {
  id: string;
  name: string;
  size: number;
  bold: boolean;
  italic: boolean;
  color: string;
}

/** Sizes match the engine's S / M / L / XL steps; colours are the panel's text colours. */
export const STYLE_PRESETS: StylePreset[] = [
  { id: 'title', name: 'Title', size: 40, bold: true, italic: false, color: '#1e1e1e' },
  { id: 'heading', name: 'Heading', size: 28, bold: true, italic: false, color: '#1e1e1e' },
  { id: 'subheading', name: 'Subheading', size: 22, bold: true, italic: false, color: '#495057' },
  { id: 'body', name: 'Body', size: 20, bold: false, italic: false, color: '#1e1e1e' },
  { id: 'caption', name: 'Caption', size: 14, bold: false, italic: false, color: '#868e96' },
  { id: 'quote', name: 'Quote', size: 20, bold: false, italic: true, color: '#495057' },
];

/** Everything the format painter copies and a saved style keeps. */
export interface TextFormat {
  fontFamily: number;
  fontSize: number;
  strokeColor: string;
  textAlign: 'left' | 'center' | 'right';
  /** Line height as a multiple of the font's own. */
  spacing: number;
  highlight: string | null;
}

export interface SavedStyle extends TextFormat {
  id: string;
  name: string;
}

/**
 * The default text look: new text starts in this font (ArchEditor's initial
 * `currentItemFontFamily`) and "Clear formatting" returns to all of it.
 * Comic Shanns, chosen by the owner; it has no bold or italic version.
 */
export const DEFAULT_FORMAT: Omit<TextFormat, 'textAlign'> = {
  fontFamily: FONT_FAMILY['Comic Shanns'],
  fontSize: 20,
  strokeColor: '#1e1e1e',
  spacing: 1,
  highlight: null,
};

/** A new saved style's id. */
export const newStyleId = () => `s${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

const KEY = 'skairo_text_styles_v1';
const MAX_SAVED = 12;

const isFormat = (v: unknown): v is SavedStyle => {
  const s = v as SavedStyle;
  return (
    !!s &&
    typeof s.id === 'string' &&
    typeof s.name === 'string' &&
    Number.isFinite(s.fontFamily) &&
    Number.isFinite(s.fontSize) &&
    typeof s.strokeColor === 'string' &&
    ['left', 'center', 'right'].includes(s.textAlign) &&
    Number.isFinite(s.spacing)
  );
};

export function loadSavedStyles(): SavedStyle[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(raw) ? raw.filter(isFormat).map(s => ({ ...s, highlight: typeof s.highlight === 'string' ? s.highlight : null })) : [];
  } catch {
    return [];
  }
}

export function storeSavedStyles(styles: SavedStyle[]): SavedStyle[] {
  const kept = styles.slice(0, MAX_SAVED);
  try {
    localStorage.setItem(KEY, JSON.stringify(kept));
  } catch {
    /* kept for this session only */
  }
  return kept;
}
