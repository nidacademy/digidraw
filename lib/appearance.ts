/**
 * Customization (Settings → Customization): the app's own logo, name, tagline,
 * accent colour and interface font. Kept in localStorage for this browser
 * (`skairo_appearance_v1`), applied at runtime by overriding CSS variables:
 * the accent rewrites the `--color-brand-*` tokens from app/globals.css, which
 * Tailwind's brand-* classes and the editor skin (editor-theme.css) both read.
 */
import { useSyncExternalStore } from 'react';

export type AppFont = 'archivo' | 'system' | 'serif' | 'rounded';

export interface Appearance {
  /** Shown in the sidebar, the editor's welcome screen and the browser tab. */
  appName: string;
  /** Line under the name in the sidebar. Empty hides it. */
  tagline: string;
  /** A data URL (PNG, JPEG, WebP or SVG), or null for the neutral default mark (DefaultMark). */
  logo: string | null;
  /** Hex accent colour, or null for the default blue. */
  accent: string | null;
  font: AppFont;
}

export const DEFAULT_APPEARANCE: Appearance = {
  appName: 'Skairo',
  tagline: 'Ideas deserve a canvas.',
  logo: null,
  accent: null,
  font: 'archivo',
};

export const DEFAULT_ACCENT = '#4c6ef5';

export const ACCENT_PRESETS: { name: string; hex: string }[] = [
  { name: 'Blue', hex: DEFAULT_ACCENT },
  { name: 'Copper', hex: '#dd7a1f' },
  { name: 'Violet', hex: '#7c3aed' },
  { name: 'Emerald', hex: '#059669' },
  { name: 'Rose', hex: '#e11d48' },
  { name: 'Teal', hex: '#0d9488' },
  { name: 'Slate', hex: '#475569' },
];

export const FONTS: { id: AppFont; name: string; stack: string }[] = [
  { id: 'archivo', name: 'Archivo', stack: "var(--font-archivo), ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif" },
  { id: 'system', name: 'System', stack: "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" },
  { id: 'rounded', name: 'Rounded', stack: "ui-rounded, 'SF Pro Rounded', 'Nunito', 'Varela Round', system-ui, sans-serif" },
  { id: 'serif', name: 'Serif', stack: "ui-serif, 'New York', Georgia, 'Times New Roman', serif" },
];

const KEY = 'skairo_appearance_v1';
const EVENT = 'skairo:appearance';
/** Bigger logos are scaled down to this many pixels on their longest side. */
export const LOGO_MAX_PX = 256;

const HEX = /^#[0-9a-f]{6}$/i;

function read(): Appearance {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (!raw || typeof raw !== 'object') return DEFAULT_APPEARANCE;
    return {
      appName: typeof raw.appName === 'string' && raw.appName.trim() ? raw.appName.slice(0, 40) : DEFAULT_APPEARANCE.appName,
      tagline: typeof raw.tagline === 'string' ? raw.tagline.slice(0, 60) : DEFAULT_APPEARANCE.tagline,
      logo: typeof raw.logo === 'string' && raw.logo.startsWith('data:image/') ? raw.logo : null,
      accent: typeof raw.accent === 'string' && HEX.test(raw.accent) ? raw.accent.toLowerCase() : null,
      font: FONTS.some(f => f.id === raw.font) ? raw.font : 'archivo',
    };
  } catch {
    return DEFAULT_APPEARANCE;
  }
}

// One cached object per stored value, so useSyncExternalStore sees a stable snapshot.
let cache: { raw: string | null; value: Appearance } | null = null;
function snapshot(): Appearance {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(KEY);
  } catch {
    /* storage blocked: defaults */
  }
  if (!cache || cache.raw !== raw) cache = { raw, value: read() };
  return cache.value;
}

/** Saves a change; returns false when the browser's storage is full (a large logo). */
export function saveAppearance(patch: Partial<Appearance>): boolean {
  const next = { ...snapshot(), ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    return false;
  }
  window.dispatchEvent(new Event(EVENT));
  return true;
}

export function resetAppearance() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(cb: () => void) {
  const onStorage = (e: StorageEvent) => e.key === KEY && cb();
  window.addEventListener(EVENT, cb);
  window.addEventListener('storage', onStorage); // other tabs
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener('storage', onStorage);
  };
}

export function useAppearance(): Appearance {
  return useSyncExternalStore(subscribe, snapshot, () => DEFAULT_APPEARANCE);
}

/* ------------------------------- colours -------------------------------- */

const toRgb = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const toHex = (rgb: number[]) => '#' + rgb.map(v => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('');
const mix = (a: number[], b: number[], t: number) => a.map((v, i) => v + (b[i] - v) * t);

/** A 50…900 scale around one colour (500), the same steps as the default scale in globals.css. */
export function brandScale(hex: string): Record<string, string> {
  const base = toRgb(hex);
  const white = [255, 255, 255];
  const black = [0, 0, 0];
  const steps: [string, number[], number][] = [
    ['50', white, 0.92],
    ['100', white, 0.8],
    ['200', white, 0.6],
    ['300', white, 0.38],
    ['400', white, 0.16],
    ['500', base, 0],
    ['600', black, 0.1],
    ['700', black, 0.27],
    ['800', black, 0.43],
    ['900', black, 0.57],
  ];
  return Object.fromEntries(steps.map(([k, to, t]) => [k, toHex(mix(base, to, t))]));
}

/** Applies the accent and font to the page (CSS variables on <html>) and the tab title. */
export function applyAppearance(a: Appearance) {
  const root = document.documentElement.style;
  const scale = a.accent && a.accent !== DEFAULT_ACCENT ? brandScale(a.accent) : null;
  for (const k of ['50', '100', '200', '300', '400', '500', '600', '700', '800', '900']) {
    if (scale) root.setProperty(`--color-brand-${k}`, scale[k]);
    else root.removeProperty(`--color-brand-${k}`);
  }
  const font = FONTS.find(f => f.id === a.font);
  if (font && a.font !== 'archivo') root.setProperty('--font-sans', font.stack);
  else root.removeProperty('--font-sans');
  document.title = a.appName === DEFAULT_APPEARANCE.appName ? 'Skairo · Ideas deserve a canvas.' : a.appName;
}

/** Reads an image file as a data URL, scaled down to LOGO_MAX_PX (SVGs are kept as they are). */
export async function readLogoFile(file: File): Promise<string> {
  if (!/^image\/(png|jpeg|webp|gif|svg\+xml)$/.test(file.type)) throw new Error('Use a PNG, JPEG, WebP, GIF or SVG image.');
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(new Error('Could not read the file.'));
    r.readAsDataURL(file);
  });
  if (file.type === 'image/svg+xml') {
    if (dataUrl.length > 400_000) throw new Error('That SVG is too large (max about 300 KB).');
    return dataUrl;
  }
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const i = new Image();
    i.onload = () => resolve(i);
    i.onerror = () => reject(new Error('Could not open the image.'));
    i.src = dataUrl;
  });
  const scale = Math.min(1, LOGO_MAX_PX / Math.max(img.width, img.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(img.width * scale));
  canvas.height = Math.max(1, Math.round(img.height * scale));
  canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/png');
}
