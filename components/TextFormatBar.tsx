'use client';

/**
 * Text format bar: a Word-style panel beside (left of) the text being typed or the
 * selected text (font, size, bold, italic, colour, highlight, alignment, direction, line
 * spacing, text styles, format painter, clear formatting, lists). Each change applies to the whole text box (Excalidraw text has one
 * style per element), to every selected text at once, as one undo step.
 *
 * Bold and italic are separate font families (lib/boardFonts.tsx), offered only
 * where the font has them; the highlight is a box behind the text
 * (lib/textHighlight.ts). Buttons keep the focus in Excalidraw's text editor,
 * so typing carries on; a field in a popup (size, hex colour) ends the typing,
 * and the bar stays on the then-selected text.
 */
import React, { useEffect, useRef, useState } from 'react';
import { CaptureUpdateAction, getCommonBounds, restoreElements } from '@excalidraw/excalidraw';
import type { AppState, ExcalidrawImperativeAPI } from '@excalidraw/excalidraw/types';
import type { ExcalidrawElement, ExcalidrawTextElement } from '@excalidraw/excalidraw/element/types';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Ban,
  Bold,
  Check,
  ChevronDown,
  GripHorizontal,
  Highlighter,
  Italic,
  List,
  ListOrdered,
  Minus,
  Paintbrush,
  RemoveFormatting,
  Trash2,
  BookmarkPlus,
  X,
  PilcrowLeft,
  PilcrowRight,
  Plus,
  UnfoldVertical,
} from 'lucide-react';
import { FONT_FAMILIES, fontCssName, fontLineHeight, splitFont, styledFont, type FontFamilyDef } from '@/lib/boardFonts';
import { displayFontName } from '@/lib/brandText';
import { HIGHLIGHT_COLORS, highlightColor, setHighlight, syncHighlights } from '@/lib/textHighlight';
import { LIST_KEY, formatList, isEmptyItem, listKind, nextMarker, type ListKind } from '@/lib/textLists';
import {
  DEFAULT_FORMAT,
  STYLE_PRESETS,
  loadSavedStyles,
  newStyleId,
  storeSavedStyles,
  type SavedStyle,
  type StylePreset,
  type TextFormat,
} from '@/lib/textStyles';

type El = ExcalidrawElement;
type TextEl = ExcalidrawTextElement;
type Mutable<T> = { -readonly [K in keyof T]: T[K] };
type Popup = 'font' | 'size' | 'color' | 'highlight' | 'spacing' | 'style' | 'styles' | null;
type Patch = (t: TextEl) => Partial<Mutable<TextEl>> | null;
/** Format painter: the copied format, the text it came from, and whether it keeps painting (double-click). */
type Painter = { source: string; format: TextFormat; sticky: boolean };

interface Props {
  api: ExcalidrawImperativeAPI | null;
  isDarkMode: boolean;
  /** Presenting, or another tool (the AI Pen's prompt) is using the space. */
  disabled?: boolean;
}

/** The panel: three columns of buttons. */
const BAR_W = 140;
const BAR_H = 342;
/** Where the user dragged the panel (canvas pixels); without it, the panel follows the text. */
const POS_KEY = 'skairo_text_bar_pos_v1';

function loadPos(): { x: number; y: number } | null {
  try {
    const v = JSON.parse(localStorage.getItem(POS_KEY) || 'null');
    return v && Number.isFinite(v.x) && Number.isFinite(v.y) ? { x: v.x, y: v.y } : null;
  } catch {
    return null;
  }
}

function savePos(pos: { x: number; y: number } | null) {
  try {
    if (pos) localStorage.setItem(POS_KEY, JSON.stringify(pos));
    else localStorage.removeItem(POS_KEY);
  } catch {
    /* kept for this session only */
  }
}

/** Widest popup (the font menu), to decide which side popups open on. */
const POPUP_W = 248;
/** Width of the style panel docked at the top right of the canvas, plus its margin. */
const PANEL_RESERVE = 248;

const SIZES = [10, 12, 14, 16, 18, 20, 24, 28, 32, 36, 40, 48, 56, 64, 72, 96, 128];
/** Excalidraw's S / M / L / XL. */
const SIZE_PRESETS: [string, number][] = [['S', 16], ['M', 20], ['L', 28], ['XL', 36]];
const TEXT_COLORS = ['#1e1e1e', '#495057', '#868e96', '#e03131', '#c2255c', '#9c36b5', '#6741d9', '#1971c2', '#0c8599', '#2f9e44', '#f08c00', '#ad6a2c', '#1f3f8a', '#9a1b10', '#ffffff'];
/** Multiples of the font's own line height. */
const SPACINGS: [string, number][] = [['Tight', 0.85], ['Single', 1], ['1.15', 1.15], ['1.5', 1.5], ['Double', 2]];

const RTL_RE = /[֐-ࣿיִ-﷿ﹰ-﻿]/;
const HEX = /^#[0-9a-f]{6}$/i;

const bump = <T extends El>(el: T, patch: Partial<Mutable<T>>): T =>
  ({ ...el, ...patch, version: el.version + 1, versionNonce: Math.floor(Math.random() * 2 ** 31), updated: Date.now() }) as T;

/** The texts the bar works on: the one being typed, or the selected ones (labels of selected shapes included). */
function targetTexts(elements: readonly El[], st: AppState): TextEl[] {
  if (st.viewModeEnabled) return [];
  const editing = st.editingTextElement;
  if (editing) {
    const live = elements.find(e => e.id === editing.id) as TextEl | undefined;
    return [live ?? (editing as TextEl)].filter(t => t.type === 'text');
  }
  const busy =
    st.newElement ||
    st.multiElement ||
    st.selectedElementsAreBeingDragged ||
    st.isResizing ||
    st.isRotating ||
    st.cursorButton === 'down' ||
    st.activeTool.type !== 'selection';
  if (busy) return [];
  const sel = st.selectedElementIds;
  return elements.filter(
    (e): e is TextEl => e.type === 'text' && !e.isDeleted && (!!sel[e.id] || (!!(e as TextEl).containerId && !!sel[(e as TextEl).containerId!])),
  );
}

/** x that keeps a text's anchor edge (from its alignment) when its width changes. */
function anchoredX(before: TextEl, width: number) {
  if (before.textAlign === 'right') return before.x + before.width - width;
  if (before.textAlign === 'center') return before.x + (before.width - width) / 2;
  return before.x;
}

const nearestSize = (size: number, dir: 1 | -1) =>
  dir > 0 ? SIZES.find(s => s > size + 0.5) ?? size : [...SIZES].reverse().find(s => s < size - 0.5) ?? size;

/**
 * Applies `patch` to the texts `ids`, re-measures them, grows shapes whose label no
 * longer fits and keeps free texts' anchor edge; `post` may change the scene further
 * (highlights). One undo step.
 */
function applyToTexts(
  api: ExcalidrawImperativeAPI,
  ids: ReadonlySet<string>,
  patch: Patch,
  appState?: Partial<AppState>,
  post?: (els: El[]) => El[],
) {
  const before = api.getSceneElementsIncludingDeleted();
  const old = new Map(before.map(e => [e.id, e]));
  let changed = false;
  const next = before.map(el => {
    if (!ids.has(el.id) || el.type !== 'text') return el;
    const p = patch(el as TextEl);
    if (!p) return el;
    changed = true;
    return bump(el as TextEl, p);
  });
  if (!changed && !post) return;
  // The engine's own measuring (refreshDimensions needs repairBindings to run).
  let measured = restoreElements(next, null, { refreshDimensions: true, repairBindings: true }) as El[];
  // A label that no longer fits grows its shape; then measure again to re-centre it.
  let grew = false;
  const byId = new Map(measured.map(e => [e.id, e]));
  measured = measured.map(el => {
    const label = el.boundElements?.find(b => b.type === 'text' && ids.has(b.id));
    if (!label) return el;
    const t = byId.get(label.id) as TextEl | undefined;
    const need = (t?.height ?? 0) + 10;
    if (!t || el.height >= need) return el;
    grew = true;
    return bump(el, { y: el.y - (need - el.height) / 2, height: need });
  });
  if (grew) measured = restoreElements(measured, null, { refreshDimensions: true, repairBindings: true }) as El[];
  measured = measured.map(el => {
    if (!ids.has(el.id) || el.type !== 'text' || (el as TextEl).containerId) return el;
    const b = old.get(el.id) as TextEl;
    const x = anchoredX(b, el.width);
    return Math.abs(x - el.x) > 0.01 ? { ...el, x } : el;
  });
  const posted = post ? post(measured) : measured;
  const elements = syncHighlights(posted) ?? posted;
  // The engine's own panel reads the style of the text being typed from appState.
  const editingId = api.getAppState().editingTextElement?.id;
  const editingNow = editingId ? elements.find(e => e.id === editingId) : undefined;
  api.updateScene({
    elements,
    appState: { ...appState, ...(editingNow ? { editingTextElement: editingNow } : {}) } as AppState,
    captureUpdate: CaptureUpdateAction.IMMEDIATELY,
  });
}

/** A text's whole format (what the painter copies and a saved style keeps). */
function formatOf(t: TextEl, scene: readonly El[]): TextFormat {
  return {
    fontFamily: t.fontFamily,
    fontSize: t.fontSize,
    strokeColor: t.strokeColor,
    textAlign: t.textAlign as TextFormat['textAlign'],
    spacing: spacingOf(t),
    highlight: highlightColor(scene, t),
  };
}

/**
 * Gives the texts `ids` the format `f`, as one undo step. A highlight is set on
 * every text; "no highlight" only removes free texts' boxes (a label's shape keeps its fill).
 */
function applyFormat(api: ExcalidrawImperativeAPI, ids: ReadonlySet<string>, f: TextFormat) {
  const free = new Set(
    api
      .getSceneElements()
      .filter(e => ids.has(e.id) && e.type === 'text' && !(e as TextEl).containerId)
      .map(e => e.id),
  );
  applyToTexts(
    api,
    ids,
    () => ({
      fontFamily: f.fontFamily,
      fontSize: f.fontSize,
      strokeColor: f.strokeColor,
      textAlign: f.textAlign,
      lineHeight: (fontLineHeight(f.fontFamily) * f.spacing) as TextEl['lineHeight'],
    }),
    { currentItemFontFamily: f.fontFamily, currentItemFontSize: f.fontSize, currentItemStrokeColor: f.strokeColor, currentItemTextAlign: f.textAlign },
    els => setHighlight(els, f.highlight ? ids : free, f.highlight),
  );
}

export default function TextFormatBar({ api, isDarkMode, disabled }: Props) {
  const [targets, setTargets] = useState<TextEl[]>([]);
  const [view, setView] = useState({ sx: 0, sy: 0, z: 1, w: 0, h: 0 });
  const [popup, setPopup] = useState<Popup>(null);
  const [sizeDraft, setSizeDraft] = useState('');
  const [hexDraft, setHexDraft] = useState('');
  /** Bold / italic asked for in a font that hasn't got it: the 'style' popup offers fonts that have. */
  const [want, setWant] = useState({ bold: false, italic: false });
  const sig = useRef('');
  // Moved by its grip: stays where it was put (until double-clicked), across boards and reloads.
  const [pinned, setPinned] = useState<{ x: number; y: number } | null>(loadPos);
  const drag = useRef<{ px: number; py: number; x: number; y: number; moved: boolean } | null>(null);
  const [saved, setSaved] = useState<SavedStyle[]>(loadSavedStyles);
  const [styleName, setStyleName] = useState('');
  // Format painter: copied format; it is applied when another text is selected.
  const [painter, setPainterState] = useState<Painter | null>(null);
  const painterRef = useRef<Painter | null>(null);
  const lastPainted = useRef('');
  const setPainter = (p: Painter | null) => {
    painterRef.current = p;
    lastPainted.current = '';
    setPainterState(p);
  };

  // Follow the text being typed / the selection, and the view.
  useEffect(() => {
    if (!api) return;
    const update = (elements: readonly El[], st: AppState) => {
      const texts = targetTexts(elements, st);
      // Format painter: paint the newly selected texts (once, or until Esc when sticky).
      const p = painterRef.current;
      if (p && texts.length && !st.editingTextElement) {
        const ids = texts.map(t => t.id).filter(id => id !== p.source);
        const key = ids.join(',');
        if (ids.length && key !== lastPainted.current) {
          lastPainted.current = key;
          setTimeout(() => applyFormat(api, new Set(ids), p.format));
          if (!p.sticky) {
            painterRef.current = null;
            setPainterState(null);
          }
        }
      }
      const s = [
        st.scrollX,
        st.scrollY,
        st.zoom.value,
        st.width,
        st.height,
        !!st.editingTextElement,
        ...texts.map(t => `${t.id}:${t.version}:${Math.round(t.x)},${Math.round(t.y)},${Math.round(t.width)},${Math.round(t.height)}`),
      ].join('|');
      if (s === sig.current) return;
      const idsBefore = sig.current.split('|').slice(6).map(p => p.split(':')[0]).join(',');
      sig.current = s;
      setTargets(texts);
      setView({ sx: st.scrollX, sy: st.scrollY, z: st.zoom.value, w: st.width, h: st.height });
      if (texts.map(t => t.id).join(',') !== idsBefore) setPopup(null);
    };
    update(api.getSceneElementsIncludingDeleted(), api.getAppState());
    return api.onChange((els, st) => update(els, st));
  }, [api]);

  /** Applies `patch` to every target text (see applyToTexts). */
  const apply = (patch: Patch, appState?: Partial<AppState>, post?: (els: El[]) => El[]) => {
    if (!api || !targets.length) return;
    applyToTexts(api, new Set(targets.map(t => t.id)), patch, appState, post);
  };

  // ⌘/Ctrl + B / I on the target texts.
  const first = targets[0];
  const split = first ? splitFont(first.fontFamily) : null;
  const family: FontFamilyDef | undefined = split?.family;
  const bold = !!split?.bold;
  const italic = !!split?.italic;
  const canBold = !!family && styledFont(family, !bold, italic) !== null;
  const canItalic = !!family && styledFont(family, bold, !italic) !== null;

  const setStyle = (b: boolean, i: boolean) =>
    apply(t => {
      const s = splitFont(t.fontFamily);
      const id = s ? styledFont(s.family, b, i) : null;
      return id === null || id === t.fontFamily ? null : { fontFamily: id, lineHeight: (fontLineHeight(id) * spacingOf(t)) as TextEl['lineHeight'] };
    });

  /** B / I: the font's own bold / italic, or (when it has none) a menu of fonts that have it. */
  const toggleStyle = (b: boolean, i: boolean, available: boolean) => {
    if (available) {
      setStyle(b, i);
      return;
    }
    setWant({ bold: b, italic: i });
    setPopup('style');
  };

  const keyRef = useRef<(e: KeyboardEvent) => void>(() => {});
  useEffect(() => {
    keyRef.current = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && painterRef.current) {
        setPainter(null);
        return;
      }
      if (!targets.length || disabled) return;
      // Enter in a list being typed: the next bullet / number (Enter on an empty item removes its marker).
      if (e.key === 'Enter' && !e.metaKey && !e.ctrlKey && !e.altKey && !e.shiftKey && !e.isComposing) {
        const ta = e.target;
        const kind = targets[0] ? listKind(targets[0]) : null;
        if (!kind || !(ta instanceof HTMLTextAreaElement) || !ta.classList.contains('excalidraw-wysiwyg')) return;
        const v = ta.value;
        const pos = ta.selectionStart;
        const start = v.lastIndexOf('\n', pos - 1) + 1;
        const endNl = v.indexOf('\n', pos);
        const line = v.slice(start, endNl === -1 ? v.length : endNl);
        e.preventDefault();
        e.stopPropagation();
        if (isEmptyItem(line)) ta.setRangeText('', start, start + line.length, 'end');
        else ta.setRangeText(`\n${nextMarker(kind, v.slice(0, start).split('\n').concat(line))}`, pos, ta.selectionEnd, 'end');
        ta.dispatchEvent(new Event('input', { bubbles: true }));
        return;
      }
      if (!(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey) return;
      const k = e.key.toLowerCase();
      if (k !== 'b' && k !== 'i') return;
      e.preventDefault();
      e.stopPropagation();
      if (k === 'b') toggleStyle(!bold, italic, canBold);
      if (k === 'i') toggleStyle(bold, !italic, canItalic);
    };
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => keyRef.current(e);
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);

  const painterHint = painter && !disabled && (
    <div
      data-text-format-bar
      onMouseDown={e => e.preventDefault()}
      className={`absolute z-[61] top-3 left-1/2 -translate-x-1/2 flex items-center gap-2 pl-3 pr-1.5 h-9 rounded-full border shadow-lg text-[12px] font-semibold ${
        isDarkMode ? 'bg-night-2 border-night-line text-zinc-100' : 'bg-paper border-sand-line text-ink'
      }`}
    >
      <Paintbrush className="w-3.5 h-3.5 text-brand-500" />
      {painter.sticky ? 'Click texts to paint the copied format · Esc to stop' : 'Click a text to paint the copied format'}
      <button
        onClick={() => setPainter(null)}
        title="Stop painting (Esc)"
        className={`w-6 h-6 rounded-full flex items-center justify-center ${isDarkMode ? 'hover:bg-night-3' : 'hover:bg-cream'}`}
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );

  if (!api || disabled) return null;
  if (!first) return painterHint || null;

  const editing = !!api.getAppState().editingTextElement;
  const scene = api.getSceneElementsIncludingDeleted();
  const [x1, y1, x2, y2] = getCommonBounds(targets.map(t => (t.containerId ? scene.find(e => e.id === t.containerId) ?? t : t)));
  const screen = { x: (x1 + view.sx) * view.z, y: (y1 + view.sy) * view.z, w: (x2 - x1) * view.z, h: (y2 - y1) * view.z };
  // Beside the text, on its left, top edges aligned. Without room on the left it
  // goes to the right of the text (clear of the style panel), else against the edge.
  // Once dragged, it stays where it was put (kept inside the canvas).
  const leftOf = screen.x - BAR_W - 12;
  const rightOf = screen.x + screen.w + 12;
  const onLeft = pinned ? true : leftOf >= 8 || rightOf + BAR_W > view.w - 8 - PANEL_RESERVE;
  const clampX = (x: number) => Math.min(Math.max(8, x), Math.max(8, view.w - BAR_W - 8));
  const clampY = (y: number) => Math.min(Math.max(8, y), Math.max(8, view.h - BAR_H - 8));
  const left = pinned ? clampX(pinned.x) : onLeft ? Math.max(8, leftOf) : rightOf;
  const top = clampY(pinned ? pinned.y : screen.y);
  // Menus open away from the text (further left when the panel is on the left and
  // there is room), and upwards only when the tallest (the font menu) wouldn't fit below.
  const popupLeft = pinned
    ? left >= POPUP_W + 16 && left + BAR_W / 2 < screen.x + screen.w / 2
      ? true
      : left + BAR_W + POPUP_W + 16 > view.w
    : onLeft
      ? left >= POPUP_W + 16
      : left + BAR_W + POPUP_W + 16 > view.w;
  const popupUp = top + 380 > view.h;

  const color = first.strokeColor;
  const hl = highlightColor(scene, first);
  const rtl = RTL_RE.test(first.text);
  const spacing = spacingOf(first);
  const list = listKind(first);
  const editingId = api.getAppState().editingTextElement?.id ?? null;
  const targetIds = new Set(targets.map(t => t.id));

  /** Bullets / numbers on (kind) or off (null). The text being typed changes through its text field. */
  const setList = (kind: ListKind | null) => {
    const ta = editingId ? document.querySelector<HTMLTextAreaElement>('textarea.excalidraw-wysiwyg') : null;
    apply(t => {
      const customData = { ...(t.customData ?? {}) };
      if (kind) customData[LIST_KEY] = kind;
      else delete customData[LIST_KEY];
      if (ta && t.id === editingId) return { customData };
      const text = formatList(t.originalText || t.text, kind);
      return { text, originalText: text, customData };
    });
    if (ta) {
      ta.value = formatList(ta.value, kind);
      ta.dispatchEvent(new Event('input', { bubbles: true }));
    }
  };

  /** A preset keeps each text's font, with bold / italic where the font has them. */
  const applyPreset = (p: StylePreset) =>
    apply(
      t => {
        const fam = splitFont(t.fontFamily)?.family;
        const id = fam ? styledFont(fam, p.bold, p.italic) ?? styledFont(fam, p.bold, false) ?? styledFont(fam, false, p.italic) ?? fam.id : t.fontFamily;
        return { fontFamily: id, fontSize: p.size, strokeColor: p.color, lineHeight: (fontLineHeight(id) * spacingOf(t)) as TextEl['lineHeight'] };
      },
      { currentItemFontSize: p.size, currentItemStrokeColor: p.color },
    );
  // A preset matches by size and colour, and by bold / italic only where the font has them.
  const presetMatch = STYLE_PRESETS.find(p => {
    if (Math.round(first.fontSize) !== p.size || first.strokeColor.toLowerCase() !== p.color) return false;
    const expected = family ? styledFont(family, p.bold, p.italic) ?? styledFont(family, p.bold, false) ?? family.id : first.fontFamily;
    return expected === first.fontFamily;
  });
  const savedMatch = saved.find(
    s => s.fontFamily === first.fontFamily && s.fontSize === first.fontSize && s.strokeColor.toLowerCase() === first.strokeColor.toLowerCase(),
  );
  const styleLabel = presetMatch?.name ?? savedMatch?.name ?? 'Styles';
  const saveStyle = () => {
    const name = styleName.trim() || `Style ${saved.length + 1}`;
    setSaved(storeSavedStyles([{ id: newStyleId(), name, ...formatOf(first, scene) }, ...saved.filter(s => s.name !== name)]));
    setStyleName('');
  };

  /** Back to the default look: font, size, colour, spacing, no highlight, no list. Alignment follows the text's direction. */
  const clearFormatting = () => {
    applyFormat(api, targetIds, { ...DEFAULT_FORMAT, textAlign: rtl ? 'right' : 'left' });
    if (targets.some(t => listKind(t))) setList(null);
  };

  const setFamily = (f: FontFamilyDef) =>
    apply(
      t => {
        const s = splitFont(t.fontFamily);
        const b = !!s?.bold;
        const i = !!s?.italic;
        const id = styledFont(f, b, i) ?? styledFont(f, b, false) ?? styledFont(f, false, i) ?? f.id;
        return { fontFamily: id, lineHeight: (fontLineHeight(id) * spacingOf(t)) as TextEl['lineHeight'] };
      },
      { currentItemFontFamily: f.id },
    );
  const setSize = (size: number) => {
    const s = Math.max(4, Math.min(400, Math.round(size)));
    apply(() => ({ fontSize: s }), { currentItemFontSize: s });
  };
  const setColor = (c: string) => apply(() => ({ strokeColor: c }), { currentItemStrokeColor: c });
  const setAlign = (a: 'left' | 'center' | 'right') => apply(() => ({ textAlign: a }), { currentItemTextAlign: a });
  const setSpacing = (factor: number) => apply(t => ({ lineHeight: (fontLineHeight(t.fontFamily) * factor) as TextEl['lineHeight'] }));
  const setHl = (c: string | null) => {
    const ids = new Set(targets.map(t => t.id));
    const next = setHighlight(api.getSceneElementsIncludingDeleted(), ids, c);
    api.updateScene({ elements: next, captureUpdate: CaptureUpdateAction.IMMEDIATELY });
    setPopup(null);
  };

  // Look: the app's surfaces and accent (the same classes as the AI Pen).
  const panel = isDarkMode ? 'bg-night-2 border-night-line text-zinc-100' : 'bg-paper border-sand-line text-ink';
  const btn = `h-8 min-w-8 px-1 rounded-lg flex items-center justify-center gap-1 transition-colors ${
    isDarkMode ? 'hover:bg-night-3' : 'hover:bg-cream'
  } disabled:opacity-35 disabled:hover:bg-transparent disabled:cursor-not-allowed`;
  const on = 'bg-brand-500 text-white hover:!bg-brand-600 shadow-sm';
  const divider = <span className={`col-span-3 h-px my-1 ${isDarkMode ? 'bg-night-line' : 'bg-sand-line'}`} />;
  const pop = `properties-content absolute z-[70] ${popupLeft ? 'right-full mr-3' : 'left-full ml-3'} ${popupUp ? 'bottom-0' : 'top-0'} rounded-xl border shadow-xl p-1.5 ${panel}`;
  const label = `px-2 pt-1.5 pb-1 text-[10px] font-bold uppercase tracking-[0.08em] ${isDarkMode ? 'text-zinc-400' : 'text-ink-soft'}`;
  const toggle = (p: Popup) => setPopup(cur => (cur === p ? null : p));

  const groups: [string, FontFamilyDef[]][] = [
    ['Basics', FONT_FAMILIES.filter(f => f.builtin)],
    ['Arabic', FONT_FAMILIES.filter(f => f.arabic)],
    ['Latin', FONT_FAMILIES.filter(f => !f.builtin && !f.arabic)],
  ];

  return (
    <>
    {painterHint}
    <div
      data-text-format-bar
      // Buttons must not take the focus from Excalidraw's text editor, or it ends the typing.
      onMouseDown={e => {
        if (!(e.target as HTMLElement).closest('input')) e.preventDefault();
      }}
      className={`absolute z-[60] grid grid-cols-3 gap-0.5 p-1.5 rounded-xl border shadow-lg text-[13px] ${panel}`}
      style={{ left, top, width: BAR_W }}
    >
      {/* Grip: drag to move the panel; double-click to put it back beside the text. */}
      <div
        className={`col-span-3 -mt-0.5 mb-0.5 h-3.5 rounded-md flex items-center justify-center touch-none ${
          pinned ? 'text-brand-500' : isDarkMode ? 'text-zinc-500' : 'text-ink-soft/60'
        } cursor-grab active:cursor-grabbing ${isDarkMode ? 'hover:bg-night-3' : 'hover:bg-cream'}`}
        title={pinned ? 'Drag to move · double-click to put it back beside the text' : 'Drag to move'}
        onPointerDown={e => {
          if (e.button !== 0) return;
          e.preventDefault(); // keeps the focus in the text being typed
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = { px: e.clientX, py: e.clientY, x: left, y: top, moved: false };
          setPopup(null);
        }}
        onPointerMove={e => {
          const d = drag.current;
          if (!d) return;
          const dx = e.clientX - d.px;
          const dy = e.clientY - d.py;
          if (!d.moved && Math.hypot(dx, dy) < 3) return;
          d.moved = true;
          setPinned({ x: clampX(d.x + dx), y: clampY(d.y + dy) });
        }}
        onPointerUp={e => {
          const d = drag.current;
          drag.current = null;
          e.currentTarget.releasePointerCapture(e.pointerId);
          if (d?.moved) savePos({ x: clampX(d.x + e.clientX - d.px), y: clampY(d.y + e.clientY - d.py) });
        }}
        onDoubleClick={() => {
          setPinned(null);
          savePos(null);
        }}
      >
        <GripHorizontal className="w-4 h-4" />
      </div>
      {/* Text styles (Title, Heading… and saved ones) + clear formatting */}
      <div className="relative col-span-2">
        <button className={`${btn} w-full !justify-between px-2 font-semibold`} title="Text styles" onClick={() => toggle('styles')}>
          <span className="truncate text-[12px]">{styleLabel}</span>
          <ChevronDown className="w-3 h-3 shrink-0 opacity-60" />
        </button>
        {popup === 'styles' && (
          <div className={`${pop} w-60 max-h-[26rem] overflow-y-auto`}>
            <div className={label}>Styles</div>
            {STYLE_PRESETS.map(p => {
              const fam = family;
              const id = fam ? styledFont(fam, p.bold, p.italic) ?? styledFont(fam, p.bold, false) ?? fam.id : first.fontFamily;
              return (
                <button
                  key={p.id}
                  onClick={() => {
                    applyPreset(p);
                    setPopup(null);
                  }}
                  className={`${btn} w-full !justify-start px-2 h-auto min-h-9 py-1 ${presetMatch?.id === p.id ? (isDarkMode ? 'bg-brand-500/20' : 'bg-brand-100') : ''}`}
                >
                  <span className="truncate leading-tight" style={{ fontFamily: `"${fontCssName(id)}"`, fontSize: Math.min(p.size, 24), color: p.color === '#1e1e1e' ? undefined : p.color }}>
                    {p.name}
                  </span>
                  <span className={`ml-auto text-[10px] tabular-nums ${isDarkMode ? 'text-zinc-500' : 'text-ink-soft'}`}>{p.size}</span>
                </button>
              );
            })}
            {saved.length > 0 && <div className={`${label} mt-1`}>My styles</div>}
            {saved.map(st => (
              <div key={st.id} className="flex items-center gap-0.5">
                <button
                  onClick={() => {
                    applyFormat(api, targetIds, st);
                    setPopup(null);
                  }}
                  className={`${btn} flex-1 min-w-0 !justify-start px-2 h-9 ${savedMatch?.id === st.id ? (isDarkMode ? 'bg-brand-500/20' : 'bg-brand-100') : ''}`}
                  style={st.highlight ? { boxShadow: `inset 3px 0 0 ${st.highlight}` } : undefined}
                >
                  <span className="truncate" style={{ fontFamily: `"${fontCssName(st.fontFamily)}"`, fontSize: Math.min(st.fontSize, 22), color: st.strokeColor }}>
                    {st.name}
                  </span>
                </button>
                <button
                  onClick={() => setSaved(storeSavedStyles(saved.filter(x => x.id !== st.id)))}
                  title={`Delete "${st.name}"`}
                  className={`${btn} shrink-0 opacity-60 hover:opacity-100`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
            <form
              className={`flex items-center gap-1 p-1 mt-1 border-t ${isDarkMode ? 'border-night-line' : 'border-sand-line'}`}
              onSubmit={e => {
                e.preventDefault();
                saveStyle();
              }}
            >
              <input
                value={styleName}
                onChange={e => setStyleName(e.target.value)}
                placeholder="Save this text's style as…"
                maxLength={30}
                className={`flex-1 min-w-0 h-8 px-2 rounded-lg border text-[12px] outline-none focus:ring-2 focus:ring-brand-500 ${isDarkMode ? 'bg-night border-night-line' : 'bg-white border-sand-line'}`}
                aria-label="New style name"
              />
              <button type="submit" title="Save as a style" className={`${btn} shrink-0 text-brand-500`}>
                <BookmarkPlus className="w-4 h-4" />
              </button>
            </form>
          </div>
        )}
      </div>
      <button className={btn} title="Clear formatting: back to the default (Comic Shanns, 20, black), no highlight or list" onClick={clearFormatting}>
        <RemoveFormatting className="w-4 h-4" />
      </button>

      {/* Font */}
      <div className="relative col-span-3">
        <button
          className={`${btn} w-full !justify-between px-2`}
          title="Font"
          onClick={() => toggle('font')}
        >
          <span className="truncate text-[14px]" style={{ fontFamily: `"${fontCssName(first.fontFamily)}"` }}>
            {family ? displayFontName(family.name) : 'Font'}
          </span>
          <ChevronDown className="w-3.5 h-3.5 shrink-0 opacity-60" />
        </button>
        {popup === 'font' && (
          <div className={`${pop} w-60 max-h-[22rem] overflow-y-auto`}>
            {groups.map(([name, fonts]) => (
              <div key={name}>
                <div className={label}>{name}</div>
                {fonts.map(f => {
                  const active = family?.id === f.id;
                  return (
                    <button
                      key={f.id}
                      onClick={() => {
                        setFamily(f);
                        setPopup(null);
                      }}
                      className={`${btn} w-full !justify-start px-2 h-9 text-[16px] ${active ? (isDarkMode ? 'bg-brand-500/20 text-brand-300' : 'bg-brand-100 text-brand-700') : ''}`}
                    >
                      <span className="truncate" style={{ fontFamily: `"${f.name}"` }}>{displayFontName(f.name)}</span>
                      <span className="ml-auto flex items-center gap-1.5">
                        {f.styles?.includes('bold') && <span className="text-[10px] font-bold opacity-50">B</span>}
                        {f.styles?.includes('italic') && <span className="text-[10px] italic opacity-50">I</span>}
                        {f.arabic && (
                          <span className="text-[10px] font-semibold px-1.5 rounded-full bg-brand-500/15 text-brand-600" style={{ fontFamily: 'Tajawal, sans-serif' }}>
                            عربي
                          </span>
                        )}
                        {active && <Check className="w-3.5 h-3.5" />}
                      </span>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Size */}
      <button className={btn} title="Smaller" onClick={() => setSize(nearestSize(first.fontSize, -1))}>
        <Minus className="w-3.5 h-3.5" />
      </button>
      <div className="relative">
        <button
          className={`${btn} w-full tabular-nums font-semibold`}
          title="Font size"
          onClick={() => {
            setSizeDraft(String(Math.round(first.fontSize)));
            toggle('size');
          }}
        >
          {Math.round(first.fontSize)}
        </button>
        {popup === 'size' && (
          <div className={`${pop} w-44`}>
            <div className="flex gap-1 p-1">
              {SIZE_PRESETS.map(([n, s]) => (
                <button key={n} onClick={() => setSize(s)} className={`${btn} flex-1 font-semibold ${Math.round(first.fontSize) === s ? on : ''}`}>
                  {n}
                </button>
              ))}
            </div>
            <form
              className="p-1"
              onSubmit={e => {
                e.preventDefault();
                const n = Number(sizeDraft);
                if (n > 0) setSize(n);
                setPopup(null);
              }}
            >
              <input
                type="number"
                min={4}
                max={400}
                value={sizeDraft}
                onChange={e => setSizeDraft(e.target.value)}
                className={`w-full h-8 px-2 rounded-lg border text-[13px] outline-none focus:ring-2 focus:ring-brand-500 ${isDarkMode ? 'bg-night border-night-line' : 'bg-white border-sand-line'}`}
                aria-label="Exact size"
              />
            </form>
            <div className="grid grid-cols-4 gap-0.5 p-1 max-h-40 overflow-y-auto">
              {SIZES.map(s => (
                <button key={s} onClick={() => setSize(s)} className={`${btn} tabular-nums ${Math.round(first.fontSize) === s ? on : ''}`}>
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
      <button className={btn} title="Bigger" onClick={() => setSize(nearestSize(first.fontSize, 1))}>
        <Plus className="w-3.5 h-3.5" />
      </button>
      {divider}

      {/* Bold / italic / colour. Fonts with one weight only offer fonts that have the style. */}
      <div className="relative">
        <button
          className={`${btn} w-full ${bold ? on : ''} ${canBold || bold ? '' : 'opacity-50'}`}
          title={canBold ? 'Bold (⌘B)' : `${family ? displayFontName(family.name) : 'This font'} has no bold: click to pick a font that has it`}
          onClick={() => toggleStyle(!bold, italic, canBold)}
        >
          <Bold className="w-4 h-4" />
        </button>
        {popup === 'style' && (
          <div className={`${pop} w-60 max-h-[22rem] overflow-y-auto`}>
            <div className={`${label} !normal-case !tracking-normal !text-[12px] !font-semibold`}>
              {family ? displayFontName(family.name) : 'This font'} has no {want.bold && want.italic ? 'bold italic' : want.bold ? 'bold' : 'italic'}
            </div>
            <div className={`px-2 pb-1.5 text-[11px] ${isDarkMode ? 'text-zinc-400' : 'text-ink-soft'}`}>Switch to a font that has it:</div>
            {FONT_FAMILIES.map(f => ({ f, id: styledFont(f, want.bold, want.italic) }))
              .filter((x): x is { f: FontFamilyDef; id: number } => x.id !== null)
              .sort((a, b) => (rtl ? Number(!!b.f.arabic) - Number(!!a.f.arabic) : 0))
              .map(({ f, id }) => (
                <button
                  key={f.id}
                  onClick={() => {
                    apply(t => ({ fontFamily: id, lineHeight: (fontLineHeight(id) * spacingOf(t)) as TextEl['lineHeight'] }), {
                      currentItemFontFamily: f.id,
                    });
                    setPopup(null);
                  }}
                  className={`${btn} w-full !justify-start px-2 h-9 text-[16px]`}
                >
                  <span className="truncate" style={{ fontFamily: `"${fontCssName(id)}"` }}>
                    {displayFontName(f.name)}
                  </span>
                  {f.arabic && (
                    <span className="ml-auto text-[10px] font-semibold px-1.5 rounded-full bg-brand-500/15 text-brand-600" style={{ fontFamily: 'Tajawal, sans-serif' }}>
                      عربي
                    </span>
                  )}
                </button>
              ))}
          </div>
        )}
      </div>
      <button
        className={`${btn} ${italic ? on : ''} ${canItalic || italic ? '' : 'opacity-50'}`}
        title={canItalic ? 'Italic (⌘I)' : `${family ? displayFontName(family.name) : 'This font'} has no italic: click to pick a font that has it`}
        onClick={() => toggleStyle(bold, !italic, canItalic)}
      >
        <Italic className="w-4 h-4" />
      </button>

      {/* Text colour */}
      <div className="relative">
        <button
          className={`${btn} flex-col !gap-0`}
          title="Text colour"
          onClick={() => {
            setHexDraft(color);
            toggle('color');
          }}
        >
          <span className="text-[15px] font-bold leading-none">A</span>
          <span className="w-4 h-[3px] rounded-full mt-0.5 border border-black/10" style={{ background: color }} />
        </button>
        {popup === 'color' && (
          <div className={`${pop} w-52`}>
            <div className={label}>Text colour</div>
            <div className="grid grid-cols-5 gap-1.5 p-1.5">
              {TEXT_COLORS.map(c => (
                <button
                  key={c}
                  onClick={() => {
                    setColor(c);
                    setPopup(null);
                  }}
                  title={c}
                  className={`w-7 h-7 rounded-full border border-black/15 hover:scale-110 transition-transform ${
                    c.toLowerCase() === color.toLowerCase() ? 'ring-2 ring-offset-2 ring-brand-500' : ''
                  } ${isDarkMode ? 'ring-offset-night-2' : 'ring-offset-paper'}`}
                  style={{ background: c }}
                />
              ))}
            </div>
            <form
              className="flex items-center gap-1.5 p-1.5"
              onSubmit={e => {
                e.preventDefault();
                const v = hexDraft.startsWith('#') ? hexDraft : `#${hexDraft}`;
                if (HEX.test(v)) setColor(v);
                setPopup(null);
              }}
            >
              <input
                type="color"
                value={HEX.test(color) ? color : '#1e1e1e'}
                onChange={e => setColor(e.target.value)}
                className="w-8 h-8 rounded-lg cursor-pointer bg-transparent"
                aria-label="Any colour"
              />
              <input
                value={hexDraft}
                onChange={e => setHexDraft(e.target.value)}
                className={`flex-1 min-w-0 h-8 px-2 rounded-lg border font-mono text-[12px] outline-none focus:ring-2 focus:ring-brand-500 ${isDarkMode ? 'bg-night border-night-line' : 'bg-white border-sand-line'}`}
                aria-label="Hex colour"
                placeholder="#1e1e1e"
              />
            </form>
          </div>
        )}
      </div>

      {/* Highlight */}
      <div className="relative">
        <button className={`${btn} flex-col !gap-0`} title="Highlight" onClick={() => toggle('highlight')}>
          <Highlighter className="w-4 h-4" />
          <span className="w-4 h-[3px] rounded-full mt-0.5 border border-black/10" style={{ background: hl ?? 'transparent' }} />
        </button>
        {popup === 'highlight' && (
          <div className={`${pop} w-48`}>
            <div className={label}>Highlight</div>
            <div className="grid grid-cols-5 gap-1.5 p-1.5">
              <button
                onClick={() => setHl(null)}
                title="No highlight"
                className={`w-7 h-7 rounded-lg border flex items-center justify-center ${isDarkMode ? 'border-night-line' : 'border-sand-line'} ${!hl ? 'ring-2 ring-brand-500' : ''}`}
              >
                <Ban className="w-3.5 h-3.5 opacity-60" />
              </button>
              {HIGHLIGHT_COLORS.map(c => (
                <button
                  key={c}
                  onClick={() => setHl(c)}
                  title={c}
                  className={`w-7 h-7 rounded-lg border border-black/10 hover:scale-110 transition-transform ${hl?.toLowerCase() === c ? 'ring-2 ring-brand-500' : ''}`}
                  style={{ background: c }}
                />
              ))}
            </div>
          </div>
        )}
      </div>
      {/* Line spacing */}
      <div className="relative col-span-2">
        <button className={`${btn} w-full`} title="Line spacing" onClick={() => toggle('spacing')}>
          <UnfoldVertical className="w-4 h-4" />
          <span className="tabular-nums text-[12px] font-semibold">{SPACINGS.find(([, f]) => Math.abs(spacing - f) < 0.03)?.[0] ?? spacing}</span>
        </button>
        {popup === 'spacing' && (
          <div className={`${pop} w-40`}>
            <div className={label}>Line spacing</div>
            {SPACINGS.map(([n, f]) => (
              <button
                key={n}
                onClick={() => {
                  setSpacing(f);
                  setPopup(null);
                }}
                className={`${btn} w-full !justify-start px-2`}
              >
                {n}
                {Math.abs(spacing - f) < 0.03 && <Check className="ml-auto w-3.5 h-3.5 text-brand-500" />}
              </button>
            ))}
          </div>
        )}
      </div>
      {divider}

      {/* Alignment */}
      {(
        [
          ['left', AlignLeft, 'Align left'],
          ['center', AlignCenter, 'Centre'],
          ['right', AlignRight, 'Align right'],
        ] as const
      ).map(([a, Icon, t]) => (
        <button key={a} className={`${btn} ${first.textAlign === a ? on : ''}`} title={t} onClick={() => setAlign(a)}>
          <Icon className="w-4 h-4" />
        </button>
      ))}
      {divider}

      {/* Direction: the engine draws text with Arabic right to left by itself; these set the matching side. */}
      <div className="col-span-3 grid grid-cols-2 gap-0.5">
      <button
        className={`${btn} text-[11px] font-semibold ${rtl ? on : ''}`}
        title="Right to left (Arabic): aligns to the right. Text with Arabic letters is always written right to left."
        onClick={() => setAlign('right')}
      >
        <PilcrowRight className="w-4 h-4" />
        RTL
      </button>
      <button
        className={`${btn} text-[11px] font-semibold ${!rtl ? on : ''}`}
        title="Left to right: aligns to the left"
        onClick={() => setAlign('left')}
      >
        <PilcrowLeft className="w-4 h-4" />
        LTR
      </button>
      </div>

      {divider}

      {/* Lists (the whole text box) and the format painter */}
      <button className={`${btn} ${list === 'bullet' ? on : ''}`} title="Bulleted list" onClick={() => setList(list === 'bullet' ? null : 'bullet')}>
        <List className="w-4 h-4" />
      </button>
      <button className={`${btn} ${list === 'number' ? on : ''}`} title="Numbered list" onClick={() => setList(list === 'number' ? null : 'number')}>
        <ListOrdered className="w-4 h-4" />
      </button>
      <button
        className={`${btn} ${painter ? on : ''}`}
        title="Format painter: click, then click another text to give it this format. Double-click to paint several texts (Esc stops)."
        onClick={() => setPainter(painter ? null : { source: first.id, format: formatOf(first, scene), sticky: false })}
        onDoubleClick={() => setPainter({ source: first.id, format: formatOf(first, scene), sticky: true })}
      >
        <Paintbrush className="w-4 h-4" />
      </button>
      {editing && <span className="sr-only">Formatting the text being typed</span>}
    </div>
    </>
  );
}

/** A text's line height as a multiple of its font's own (1 = the font's default). */
function spacingOf(t: TextEl): number {
  return Math.round((t.lineHeight / fontLineHeight(t.fontFamily)) * 100) / 100;
}
