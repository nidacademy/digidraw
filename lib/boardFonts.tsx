/**
 * Fonts for text on the board: the extra fonts in Excalidraw's FONT FAMILY menu,
 * and bold / italic versions for the text format bar (components/TextFormatBar.tsx).
 *
 * Excalidraw 0.18 has no API for adding fonts: its picker lists the fonts in a
 * private registry (`Fonts.registered`, a Map from font id to metadata and font
 * faces), and text is drawn and measured by the name it finds for an id in the
 * exported `FONT_FAMILY` map. So:
 *  - the names go into `FONT_FAMILY`;
 *  - the registry Map is caught when Excalidraw builds it (lazily, on first use)
 *    by watching `Map.prototype.set` for its entries, and our fonts are added
 *    to it, built with Excalidraw's own font-face class. From then on Excalidraw
 *    treats them like its own: picker, measuring, loading, and embedding in SVG
 *    exports.
 * Import this module before anything renders Excalidraw (WhiteboardApp does).
 *
 * Excalidraw text has no weight or style, so bold and italic are separate font
 * families ("Inter Bold", id 300+), hidden from Excalidraw's menu (`fallback`).
 * The ids are saved in boards: never reuse or renumber them (nor a family's
 * `slot`, which numbers its styles). A board that uses them opened elsewhere
 * (excalidraw.com) shows its default font instead.
 *
 * It also fixes the menu's labels: they come from `FontFace.family`, which
 * the browser quotes when the name has a space ("Lilita One").
 *
 * The files are in public/fonts/board (OFL / Apache, see LICENSES.txt there),
 * split into Arabic / Latin / Latin Extended subsets that load only when the
 * text needs them. Relies on Excalidraw internals: re-check after upgrading.
 */
import { createElement, type ReactElement } from 'react';
import { FONT_FAMILY } from '@excalidraw/excalidraw';
import { BookOpen, Code, Highlighter, PenLine, Type } from 'lucide-react';

const ARABIC = 'U+0600-06FF,U+0750-077F,U+0870-088E,U+0890-0891,U+0897-08E1,U+08E3-08FF,U+200C-200E,U+2010-2011,U+204F,U+2E41,U+FB50-FDFF,U+FE70-FE74,U+FE76-FEFC';
const LATIN = 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD';
const LATIN_EXT = 'U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF';
const RANGES = { arabic: ARABIC, latin: LATIN, 'latin-ext': LATIN_EXT } as const;
type Subset = keyof typeof RANGES;

export type FontKind = 'arabic' | 'sans' | 'serif' | 'hand' | 'marker' | 'mono';
export type FontStyle = 'bold' | 'italic' | 'boldItalic';
type Metrics = { unitsPerEm: number; ascender: number; descender: number; lineHeight: number };

export interface FontFamilyDef {
  /** Regular font id. Saved in boards: never change. Excalidraw uses 1–9, and 100 / 1000 for its fallback fonts. */
  id: number;
  /** CSS family name, also the label in the menus. */
  name: string;
  kind: FontKind;
  /** Writes Arabic (tagged in the menus). */
  arabic?: boolean;
  /** Excalidraw's own font: only its styles are added here. */
  builtin?: boolean;
  /** File prefix in public/fonts/board. */
  file?: string;
  subsets?: Subset[];
  /**
   * Excalidraw centres text in its line box with these, so they describe the
   * glyphs as drawn (some fonts' own hhea values are far off, e.g. Tajawal).
   * Built-in fonts use Excalidraw's.
   */
  metrics?: Metrics;
  /** Style ids are 300 + slot × 4 + 1 (bold), 2 (italic), 3 (bold italic). Never change. */
  slot?: number;
  styles?: FontStyle[];
}

const ALL_STYLES: FontStyle[] = ['bold', 'italic', 'boldItalic'];

/** Every font the format bar offers, in menu order. */
export const FONT_FAMILIES: FontFamilyDef[] = [
  { id: FONT_FAMILY.Excalifont, name: 'Excalifont', kind: 'hand', builtin: true },
  { id: FONT_FAMILY.Nunito, name: 'Nunito', kind: 'sans', builtin: true, file: 'nunito', subsets: ['latin', 'latin-ext'], slot: 0, styles: ALL_STYLES },
  { id: FONT_FAMILY['Comic Shanns'], name: 'Comic Shanns', kind: 'mono', builtin: true },
  { id: FONT_FAMILY['Lilita One'], name: 'Lilita One', kind: 'marker', builtin: true },
  { id: 200, name: 'Cairo', file: 'cairo', subsets: ['arabic', 'latin', 'latin-ext'], kind: 'arabic', arabic: true, slot: 1, styles: ['bold'], metrics: { unitsPerEm: 1000, ascender: 1000, descender: -430, lineHeight: 1.45 } },
  { id: 201, name: 'Tajawal', file: 'tajawal', subsets: ['arabic', 'latin'], kind: 'arabic', arabic: true, slot: 2, styles: ['bold'], metrics: { unitsPerEm: 1000, ascender: 1000, descender: -380, lineHeight: 1.4 } },
  { id: 202, name: 'Amiri', file: 'amiri', subsets: ['arabic', 'latin', 'latin-ext'], kind: 'arabic', arabic: true, slot: 3, styles: ALL_STYLES, metrics: { unitsPerEm: 1000, ascender: 1124, descender: -634, lineHeight: 1.75 } },
  { id: 203, name: 'Aref Ruqaa', file: 'aref-ruqaa', subsets: ['arabic', 'latin', 'latin-ext'], kind: 'arabic', arabic: true, slot: 4, styles: ['bold'], metrics: { unitsPerEm: 1000, ascender: 1221, descender: -244, lineHeight: 1.75 } },
  { id: 204, name: 'Lalezar', file: 'lalezar', subsets: ['arabic', 'latin', 'latin-ext'], kind: 'arabic', arabic: true, metrics: { unitsPerEm: 1000, ascender: 979, descender: -588, lineHeight: 1.55 } },
  { id: 210, name: 'Inter', file: 'inter', subsets: ['latin', 'latin-ext'], kind: 'sans', slot: 6, styles: ALL_STYLES, metrics: { unitsPerEm: 2048, ascender: 1984, descender: -494, lineHeight: 1.25 } },
  { id: 211, name: 'Caveat', file: 'caveat', subsets: ['latin', 'latin-ext'], kind: 'hand', slot: 7, styles: ['bold'], metrics: { unitsPerEm: 1000, ascender: 960, descender: -300, lineHeight: 1.25 } },
  { id: 212, name: 'Patrick Hand', file: 'patrick-hand', subsets: ['latin', 'latin-ext'], kind: 'hand', metrics: { unitsPerEm: 1000, ascender: 1042, descender: -312, lineHeight: 1.35 } },
  { id: 213, name: 'Permanent Marker', file: 'permanent-marker', subsets: ['latin'], kind: 'marker', metrics: { unitsPerEm: 1024, ascender: 1136, descender: -325, lineHeight: 1.4 } },
  { id: 214, name: 'Playfair Display', file: 'playfair-display', subsets: ['latin', 'latin-ext'], kind: 'serif', slot: 10, styles: ALL_STYLES, metrics: { unitsPerEm: 1000, ascender: 1082, descender: -251, lineHeight: 1.3 } },
  { id: 215, name: 'Merriweather', file: 'merriweather', subsets: ['latin', 'latin-ext'], kind: 'serif', slot: 11, styles: ALL_STYLES, metrics: { unitsPerEm: 2000, ascender: 1968, descender: -546, lineHeight: 1.3 } },
  { id: 216, name: 'JetBrains Mono', file: 'jetbrains-mono', subsets: ['latin', 'latin-ext'], kind: 'mono', slot: 12, styles: ALL_STYLES, metrics: { unitsPerEm: 1000, ascender: 1020, descender: -300, lineHeight: 1.3 } },
  { id: 217, name: 'Instrument Serif', file: 'instrument-serif', subsets: ['latin', 'latin-ext'], kind: 'serif', slot: 13, styles: ['italic'], metrics: { unitsPerEm: 1000, ascender: 990, descender: -310, lineHeight: 1.2 } },
  { id: 218, name: 'Geist', file: 'geist', subsets: ['latin', 'latin-ext'], kind: 'sans', slot: 14, styles: ['bold'], metrics: { unitsPerEm: 1000, ascender: 1005, descender: -295, lineHeight: 1.25 } },
  { id: 219, name: 'Geist Mono', file: 'geist-mono', subsets: ['latin', 'latin-ext'], kind: 'mono', slot: 15, styles: ['bold'], metrics: { unitsPerEm: 1000, ascender: 1005, descender: -295, lineHeight: 1.3 } },
];

const STYLE_FILE: Record<FontStyle, string> = { bold: '700-normal', italic: '400-italic', boldItalic: '700-italic' };
const STYLE_NAME: Record<FontStyle, string> = { bold: 'Bold', italic: 'Italic', boldItalic: 'Bold Italic' };
const STYLE_OFFSET: Record<FontStyle, number> = { bold: 1, italic: 2, boldItalic: 3 };

const styleId = (f: FontFamilyDef, s: FontStyle) => 300 + f.slot! * 4 + STYLE_OFFSET[s];

/** Every font id this module knows → its family and style. */
const BY_ID = new Map<number, { family: FontFamilyDef; bold: boolean; italic: boolean; name: string }>();
for (const f of FONT_FAMILIES) {
  BY_ID.set(f.id, { family: f, bold: false, italic: false, name: f.name });
  for (const s of f.styles ?? []) {
    BY_ID.set(styleId(f, s), { family: f, bold: s !== 'italic', italic: s !== 'bold', name: `${f.name} ${STYLE_NAME[s]}` });
  }
}

/** Family, bold and italic of a text's font id (null for fonts not offered, e.g. Virgil). */
export function splitFont(id: number) {
  return BY_ID.get(id) ?? null;
}

/** The font id for a family in a style, or null when the family has no such style. */
export function styledFont(family: FontFamilyDef, bold: boolean, italic: boolean): number | null {
  if (!bold && !italic) return family.id;
  const s: FontStyle = bold && italic ? 'boldItalic' : bold ? 'bold' : 'italic';
  return family.styles?.includes(s) ? styleId(family, s) : null;
}

/** CSS family name of a font id, for previews. */
export function fontCssName(id: number): string {
  return BY_ID.get(id)?.name ?? 'Excalifont';
}

/** The line height Excalidraw uses for a font (what a text gets when its font is chosen). */
export function fontLineHeight(id: number): number {
  const reg = (globalThis as Global).__digidrawFontRegistry;
  const m = reg?.get(id)?.metadata.metrics as Metrics | undefined;
  return m?.lineHeight ?? 1.25;
}

/** The same size and stroke as Excalidraw's own font icons. */
function icon(kind: FontKind): ReactElement {
  if (kind === 'arabic') {
    return createElement(
      'svg',
      { viewBox: '0 0 20 20', width: 20, height: 20, fill: 'currentColor', 'aria-hidden': true },
      createElement('text', { x: 10, y: 14.5, textAnchor: 'middle', fontSize: 15, fontFamily: 'Tajawal, Cairo, sans-serif' }, 'ع'),
    );
  }
  const Icon = { sans: Type, serif: BookOpen, hand: PenLine, marker: Highlighter, mono: Code }[kind];
  return createElement(Icon, { size: 16, strokeWidth: 1.5, 'aria-hidden': true });
}

interface FontFaceLike {
  fontFace: FontFace;
}
type FontFaceClass = new (family: string, uri: string, descriptors?: FontFaceDescriptors) => FontFaceLike;
interface RegistryEntry {
  metadata: { metrics: unknown; icon?: unknown; fallback?: true };
  fontFaces: FontFaceLike[];
}
type Registry = Map<number, RegistryEntry>;
type Global = typeof globalThis & { __digidrawFontRegistry?: Registry };

const isEntry = (key: unknown, value: unknown): value is RegistryEntry =>
  typeof key === 'number' &&
  !!value &&
  typeof value === 'object' &&
  Array.isArray((value as RegistryEntry).fontFaces) &&
  !!(value as RegistryEntry).metadata?.metrics;

/** "\"Lilita One\"" → "Lilita One" on the face itself, so the menu shows the plain name. */
function unquote(face: FontFace) {
  const raw = face.family;
  const plain = raw.replace(/^["']|["']$/g, '');
  if (plain !== raw) Object.defineProperty(face, 'family', { value: plain, configurable: true });
}

function addFonts(registry: Registry, FaceClass: FontFaceClass) {
  const base = `${window.location.origin}/fonts/board/`;
  const add = (id: number, name: string, entry: Omit<RegistryEntry, 'fontFaces'>, files: [string, Subset][]) => {
    if (registry.has(id)) {
      // A newer Excalidraw took this id: pick a free one (and migrate saved boards).
      console.warn(`[boardFonts] font id ${id} (${name}) is already used by Excalidraw; skipped`);
      return;
    }
    const fontFaces = files.map(([file, s]) => new FaceClass(name, `${base}${file}`, { unicodeRange: RANGES[s], display: 'swap' }));
    registry.set(id, { ...entry, fontFaces });
    // Excalidraw adds faces to the page only when a board uses them; the menus
    // write each name in its font, so they must be known before. The browser
    // still downloads a file only when text in its range is drawn.
    for (const f of fontFaces) if (!document.fonts.has(f.fontFace)) document.fonts.add(f.fontFace);
  };
  for (const f of FONT_FAMILIES) {
    const subsets = f.subsets ?? [];
    if (!f.builtin) {
      add(f.id, f.name, { metadata: { metrics: f.metrics, icon: icon(f.kind) } }, subsets.map(s => [`${f.file}-${s}-400-normal.woff2`, s]));
    }
    const metrics = f.metrics ?? registry.get(f.id)?.metadata.metrics;
    for (const s of f.styles ?? []) {
      // `fallback` keeps the styles out of Excalidraw's own menu; the format bar offers them.
      add(styleId(f, s), `${f.name} ${STYLE_NAME[s]}`, { metadata: { metrics, icon: icon(f.kind), fallback: true } }, subsets.map(sub => [`${f.file}-${sub}-${STYLE_FILE[s]}.woff2`, sub]));
    }
  }
  for (const entry of registry.values()) entry.fontFaces.forEach(f => unquote(f.fontFace));
}

/** Tags the Arabic fonts in Excalidraw's menu (styled in editor-theme.css). */
function addPickerTags() {
  const ids = FONT_FAMILIES.filter(f => f.arabic).map(f => f.id);
  const style = document.createElement('style');
  style.dataset.digidraw = 'board-fonts';
  style.textContent = ids
    .map(id => `.digidraw-editor .dropdown-menu.fonts .dropdown-menu-item[value="${id}"] .dropdown-menu-item__text::after{content:"عربي"}`)
    .join('\n');
  document.head.appendChild(style);
}

function install() {
  if (typeof window === 'undefined') return;
  const g = globalThis as Global;
  const names = FONT_FAMILY as Record<string, number>;
  for (const [id, { name }] of BY_ID) if (!(name in names)) names[name] = id;
  if (!document.querySelector('style[data-digidraw="board-fonts"]')) addPickerTags();
  if (g.__digidrawFontRegistry) return; // module re-run by hot reload: already added

  const originalSet = Map.prototype.set;
  const restore = () => {
    if (Map.prototype.set === patchedSet) Map.prototype.set = originalSet;
  };
  function patchedSet<K, V>(this: Map<K, V>, key: K, value: V): Map<K, V> {
    const result = originalSet.call(this, key, value) as Map<K, V>;
    if (!g.__digidrawFontRegistry && isEntry(key, value) && value.fontFaces[0]) {
      restore();
      const registry = this as unknown as Registry;
      g.__digidrawFontRegistry = registry;
      const FaceClass = value.fontFaces[0].constructor as FontFaceClass;
      // Excalidraw is still filling the Map with its own fonts: add ours after.
      queueMicrotask(() => addFonts(registry, FaceClass));
    }
    return result;
  }
  // Removed again as soon as Excalidraw builds the registry (its first render or
  // export); until then each Map.set pays one cheap type check.
  Map.prototype.set = patchedSet;
}

install();
