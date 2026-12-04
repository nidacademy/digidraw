'use client';

/**
 * AI Pen: write content into a place on the board.
 *
 * - Select something (frame, text, shapes): a ✨ button appears next to it.
 * - Or turn on the pen (header button) and drag a box (or click) on the canvas.
 * Either opens a prompt bar; the answer is laid out in the board's style
 * (lib/penLayout.ts) and added as one undo step.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CaptureUpdateAction, getCommonBounds } from '@excalidraw/excalidraw';
import type { AppState, ExcalidrawImperativeAPI } from '@excalidraw/excalidraw/types';
import type { ExcalidrawElement } from '@excalidraw/excalidraw/element/types';
import {
  BookOpen,
  ClipboardList,
  FileText,
  FoldVertical,
  Languages,
  Lightbulb,
  List,
  ListOrdered,
  ListPlus,
  Loader2,
  PenLine,
  Play,
  Quote,
  Rocket,
  Sparkles,
  Zap,
  SpellCheck,
  UnfoldVertical,
  Wand2,
  X,
  type LucideIcon,
} from 'lucide-react';
import {
  PEN_FORMATS,
  PEN_LENGTHS,
  PEN_PRESETS_AREA,
  PEN_PRESETS_TEXT,
  PEN_PRESETS_TOPIC,
  isTopicText,
  presetPrompt,
  type PenBlock,
  type PenFormat,
  type PenLength,
  type PenModeChoice,
  type PenPreset,
} from '@/lib/aiPen';
import { applyPen, loadPenFont, planPen, type PenTarget } from '@/lib/penLayout';
import { loadAiSettings, needsKey, textProviderChain } from '@/lib/aiSettings';
import { getTextProvider } from '@/lib/aiProviders';

interface AiPenProps {
  api: ExcalidrawImperativeAPI | null;
  isDarkMode: boolean;
  /** Hidden while presenting. */
  disabled: boolean;
  /** Drag-a-box mode (the header's AI Pen button). */
  drawing: boolean;
  onDrawingChange: (on: boolean) => void;
  boardTitle: string;
  /** ⚡ Visualize: opens the Visualize panel on the selected text. */
  onVisualize?: (text: string) => void;
  /** ▶ Walkthrough: turns the selected diagram into step-by-step slides. */
  onWalkthrough?: (ids: string[]) => void;
  /** The prompt bar opened or closed (the text format bar steps aside meanwhile). */
  onPromptChange?: (open: boolean) => void;
}

type View = { sx: number; sy: number; z: number };
type Rect = { x: number; y: number; w: number; h: number };

const BAR_W = 460;
/** Width of the style panel docked at the top right of the canvas, plus its margin. */
const PANEL_RESERVE = 248;
const LENGTH_KEY = 'skairo_pen_length';

function loadLength(): PenLength {
  try {
    const v = localStorage.getItem(LENGTH_KEY);
    return PEN_LENGTHS.some(l => l.id === v) ? (v as PenLength) : 'medium';
  } catch {
    return 'medium';
  }
}

const PRESET_ICONS: Record<string, LucideIcon> = {
  expand: UnfoldVertical,
  shorten: FoldVertical,
  simplify: Wand2,
  bullets: List,
  translate: Languages,
  fix: SpellCheck,
  explain: Lightbulb,
  example: Quote,
  more: ListPlus,
  summary: FileText,
  intro: Rocket,
  points: ClipboardList,
  steps: ListOrdered,
  definition: BookOpen,
};

/** Scene rectangle of the target. */
function targetBounds(api: ExcalidrawImperativeAPI, t: PenTarget): Rect | null {
  if (t.kind === 'area') return { x: t.x, y: t.y, w: Math.max(t.w, 1), h: Math.max(t.h, 1) };
  const ids = new Set(t.ids);
  const els = api.getSceneElements().filter(el => ids.has(el.id));
  if (!els.length) return null;
  const [x1, y1, x2, y2] = getCommonBounds(els);
  return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
}

const toScreen = (r: Rect, v: View): Rect => ({ x: (r.x + v.sx) * v.z, y: (r.y + v.sy) * v.z, w: r.w * v.z, h: r.h * v.z });

/** The selection the ✨ button belongs to, when the user isn't in the middle of something. */
function idleSelection(appState: AppState): string[] {
  const busy =
    appState.editingTextElement ||
    appState.newElement ||
    appState.multiElement ||
    appState.selectedElementsAreBeingDragged ||
    appState.isResizing ||
    appState.isRotating ||
    appState.cursorButton === 'down' ||
    appState.activeTool.type !== 'selection' ||
    appState.viewModeEnabled;
  if (busy) return [];
  return Object.keys(appState.selectedElementIds).filter(id => appState.selectedElementIds[id]);
}

export default function AiPen({ api, isDarkMode, disabled, drawing, onDrawingChange, boardTitle, onVisualize, onWalkthrough, onPromptChange }: AiPenProps) {
  const [view, setView] = useState<View>({ sx: 0, sy: 0, z: 1 });
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [selection, setSelection] = useState<{ ids: string[]; rect: Rect } | null>(null);
  const [target, setTarget] = useState<PenTarget | null>(null);
  const [drag, setDrag] = useState<{ x0: number; y0: number; x1: number; y1: number } | null>(null);
  const [prompt, setPrompt] = useState('');
  const [format, setFormat] = useState<PenFormat>('auto');
  const [length, setLengthState] = useState<PenLength>(loadLength);
  const setLength = (l: PenLength) => {
    setLengthState(l);
    try {
      localStorage.setItem(LENGTH_KEY, l);
    } catch {
      /* remembered for this session only */
    }
  };
  const [mode, setMode] = useState<PenModeChoice>('auto');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [providerName, setProviderName] = useState('');
  const overlayRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const sig = useRef('');

  useEffect(() => {
    onPromptChange?.(!!target);
  }, [target, onPromptChange]);

  // Follow the view and the selection.
  useEffect(() => {
    if (!api) return;
    const update = (appState: AppState) => {
      const v = { sx: appState.scrollX, sy: appState.scrollY, z: appState.zoom.value };
      const ids = idleSelection(appState);
      const els = ids.length ? api.getSceneElements().filter(el => appState.selectedElementIds[el.id]) : [];
      const b = els.length ? getCommonBounds(els) : null;
      const rect = b ? { x: b[0], y: b[1], w: b[2] - b[0], h: b[3] - b[1] } : null;
      const s = `${v.sx}|${v.sy}|${v.z}|${appState.width}|${appState.height}|${ids.join(',')}|${rect ? Object.values(rect).map(Math.round).join(',') : ''}`;
      if (s === sig.current) return;
      sig.current = s;
      setView(v);
      setSize({ w: appState.width, h: appState.height });
      setSelection(rect ? { ids, rect } : null);
    };
    update(api.getAppState());
    return api.onChange((_els, appState) => update(appState));
  }, [api]);

  const close = useCallback(() => {
    abortRef.current?.abort();
    setTarget(null);
    setBusy(false);
    setError('');
  }, []);

  const open = useCallback((t: PenTarget) => {
    const ai = loadAiSettings();
    setProviderName(getTextProvider(ai.textProvider).name);
    setTarget(t);
    setError('');
    setMode('auto');
  }, []);

  // Esc leaves the drawing mode.
  useEffect(() => {
    if (!drawing) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setDrag(null);
        onDrawingChange(false);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [drawing, onDrawingChange]);

  if (!api || disabled) return null;

  // Context always comes from the "add" plan; the rewrite plan only exists when the selection holds text.
  const scene = target ? api.getSceneElements() : [];
  const addPlan = target ? planPen(scene, target, 'add') : null;
  const replacePlan = target && addPlan?.canReplace ? planPen(scene, target, 'replace') : null;
  const choice: PenModeChoice = addPlan?.canReplace ? mode : 'add';
  const plan = choice === 'replace' ? replacePlan : addPlan;
  const label = !plan ? '' : choice === 'auto' ? `${addPlan!.label.replace(/^Below the /, 'The ')} · auto` : plan.label;
  const bounds = target ? targetBounds(api, target) : null;
  const screen = bounds ? toScreen(bounds, view) : null;

  /** Send the typed prompt, or a quick action (`over`) with the typed words as extra detail. */
  const submit = async (over?: { prompt: string; mode: PenModeChoice; format: PenFormat }) => {
    if (!target || !plan || busy) return;
    const text = (over?.prompt ?? prompt).trim();
    const sendMode = over?.mode ?? choice;
    const sendFormat = over?.format ?? format;
    if (!text) {
      setError('Write what the pen should do, or pick a quick action.');
      return;
    }
    const ai = loadAiSettings();
    if (needsKey(ai)) {
      setError(`Add your ${getTextProvider(ai.textProvider).name} key in Settings → AI integration.`);
      return;
    }
    setBusy(true);
    setError('');
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    try {
      const res = await fetch('/api/ai/write', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: ctrl.signal,
        body: JSON.stringify({
          prompt: text,
          format: sendFormat,
          length,
          mode: sendMode,
          inShape: replacePlan?.mode === 'box',
          ...addPlan!.request,
          board: boardTitle,
          providers: textProviderChain(ai),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || `Request failed (${res.status})`);
      const blocks = (data?.blocks ?? []) as PenBlock[];
      if (!blocks.length) throw new Error('The AI wrote nothing usable. Try rephrasing.');
      // Auto: the AI says whether it rewrote the selection or wrote new content.
      const action = sendMode === 'auto' ? (data?.action === 'replace' ? 'replace' : 'add') : sendMode;
      // The board may have changed while waiting: plan again on the current scene.
      const fresh = planPen(api.getSceneElements(), target, action) ?? plan;
      await loadPenFont(fresh, blocks);
      if (ctrl.signal.aborted) return;
      const { elements, select } = applyPen(api.getSceneElementsIncludingDeleted(), fresh, blocks);
      api.updateScene({
        elements: elements as ExcalidrawElement[],
        appState: { selectedElementIds: Object.fromEntries(select.map(id => [id, true as const])) },
        captureUpdate: CaptureUpdateAction.IMMEDIATELY, // one undo step
      });
      setPrompt('');
      setTarget(null);
    } catch (e) {
      if ((e as { name?: string })?.name === 'AbortError') return;
      setError(e instanceof Error ? e.message : 'Something went wrong.');
    } finally {
      if (abortRef.current === ctrl) {
        abortRef.current = null;
        setBusy(false);
      }
    }
  };

  // A selected title or short term gets topic actions (Definition, Explain…); a paragraph gets rewrite actions.
  const presets = !addPlan?.canReplace ? PEN_PRESETS_AREA : isTopicText(addPlan.request.selected) ? PEN_PRESETS_TOPIC : PEN_PRESETS_TEXT;
  const runPreset = (p: PenPreset) => {
    if (!addPlan) return;
    const r = addPlan.request;
    // On an empty spot there is no topic to work from: the typed words must give it.
    if (!r.selected && !r.frame && !r.nearby && !prompt.trim()) {
      setError('Type the topic first (e.g. "Load balancers"), then pick the action.');
      return;
    }
    void submit({ prompt: presetPrompt(p, addPlan.rtlHint, prompt), mode: p.mode, format: p.format });
  };

  /* ------------------------------ Drawing ------------------------------ */

  const local = (e: React.PointerEvent) => {
    const r = overlayRef.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const onDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    (e.target as Element).setPointerCapture(e.pointerId);
    const p = local(e);
    setDrag({ x0: p.x, y0: p.y, x1: p.x, y1: p.y });
  };
  const onMove = (e: React.PointerEvent) => {
    if (!drag) return;
    const p = local(e);
    setDrag({ ...drag, x1: p.x, y1: p.y });
  };
  const onUp = () => {
    if (!drag) return;
    const x = Math.min(drag.x0, drag.x1) / view.z - view.sx;
    const y = Math.min(drag.y0, drag.y1) / view.z - view.sy;
    const w = Math.abs(drag.x1 - drag.x0) / view.z;
    const h = Math.abs(drag.y1 - drag.y0) / view.z;
    setDrag(null);
    onDrawingChange(false);
    api.updateScene({ appState: { selectedElementIds: {} }, captureUpdate: CaptureUpdateAction.NEVER });
    open({ kind: 'area', x, y, w, h });
  };

  /* -------------------------------- UI -------------------------------- */

  const panel = isDarkMode ? 'bg-night-2 border-night-line text-zinc-100' : 'bg-paper border-sand-line text-ink';
  const muted = isDarkMode ? 'text-zinc-400' : 'text-ink-soft';
  const field = isDarkMode
    ? 'bg-night border-night-line text-zinc-100 placeholder:text-zinc-500'
    : 'bg-white border-sand-line text-ink placeholder:text-ink-soft/60';
  const chipOff = isDarkMode ? 'border-night-line text-zinc-300 hover:bg-night-3' : 'border-sand-line text-ink-soft hover:bg-cream';
  const chipOn = `border-brand-500 bg-brand-500/15 ${isDarkMode ? 'text-brand-400' : 'text-brand-700'}`;

  // Excalidraw's style panel is docked at the top right (editor-theme.css), so the
  // spark and the prompt bar keep clear of that strip.
  const rightReserve = PANEL_RESERVE;

  // Prompt bar below the target (above it when there's no room), kept inside the canvas.
  let barStyle: React.CSSProperties | undefined;
  if (screen) {
    const below = screen.y + screen.h + 12;
    const top = below + 230 < size.h ? below : Math.max(8, screen.y - 242);
    const left = Math.min(Math.max(8, screen.x), Math.max(8, size.w - BAR_W - 8 - rightReserve));
    barStyle = { left, top: Math.min(Math.max(8, top), Math.max(8, size.h - 240)), width: BAR_W };
  }

  const showSpark = !target && !drawing && selection;
  const spark = selection ? toScreen(selection.rect, view) : null;
  // The selected text (labels of selected shapes included), in reading order, for ⚡ Visualize.
  const selectedText = (() => {
    if (!showSpark || !selection || !api || !onVisualize) return '';
    const ids = new Set(selection.ids);
    const texts = api
      .getSceneElements()
      .filter(e => e.type === 'text' && (ids.has(e.id) || (e.containerId && ids.has(e.containerId))))
      .sort((a, b) => a.y - b.y || a.x - b.x) as { text: string; originalText?: string }[];
    return texts.map(t => t.originalText || t.text).join('\n').trim();
  })();

  // A diagram is selected (a frame, or two or more boxes): offer ▶ Walkthrough.
  const canWalk = (() => {
    if (!showSpark || !selection || !api || !onWalkthrough) return false;
    const ids = new Set(selection.ids);
    const picked = api.getSceneElements().filter(e => ids.has(e.id));
    return picked.some(e => e.type === 'frame') || picked.filter(e => e.type === 'rectangle' || e.type === 'ellipse' || e.type === 'diamond').length >= 2;
  })();

  return (
    <>
      {drawing && (
        <div
          ref={overlayRef}
          data-ai-pen
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          className="absolute inset-0 z-[55] cursor-crosshair"
        >
          {drag ? (
            <div
              className="absolute border-2 border-dashed border-brand-500 bg-brand-500/10 rounded-md"
              style={{
                left: Math.min(drag.x0, drag.x1),
                top: Math.min(drag.y0, drag.y1),
                width: Math.abs(drag.x1 - drag.x0),
                height: Math.abs(drag.y1 - drag.y0),
              }}
            />
          ) : (
            <div className={`absolute top-16 left-1/2 -translate-x-1/2 px-3 py-1.5 rounded-full border text-[11px] font-semibold shadow-lg ${panel}`}>
              <PenLine className="inline w-3.5 h-3.5 mr-1.5 text-brand-500" />
              Drag a box where the AI Pen should write, or click a spot · Esc to cancel
            </div>
          )}
        </div>
      )}

      {showSpark && spark && (
        <div
          data-ai-pen
          className="absolute z-[50] flex items-center gap-1.5"
          style={{
            left: Math.max(8, Math.min(spark.x + spark.w - 4, size.w - 110 - (selectedText ? 110 : 0) - (canWalk ? 130 : 0) - rightReserve)),
            top: Math.max(8, spark.y - 44),
          }}
        >
          <button
            onClick={() => open({ kind: 'selection', ids: selection.ids })}
            title="AI Pen: write here"
            className="h-8 px-2.5 rounded-full flex items-center gap-1.5 text-xs font-semibold text-white bg-gradient-to-r from-brand-600 to-brand-500 hover:from-brand-700 hover:to-brand-600 shadow-lg"
          >
            <Sparkles className="w-3.5 h-3.5" />
            AI Pen
          </button>
          {selectedText && onVisualize && (
            <button
              onClick={() => onVisualize(selectedText)}
              title="Visualize: turn this text into a visual"
              className={`h-8 px-2.5 rounded-full flex items-center gap-1.5 text-xs font-semibold border shadow-lg ${
                isDarkMode ? 'bg-night-2 border-night-line text-zinc-100 hover:bg-night-3' : 'bg-paper border-sand-line text-ink hover:bg-cream'
              }`}
            >
              <Zap className="w-3.5 h-3.5 text-brand-500" />
              Visualize
            </button>
          )}
          {canWalk && (
            <button
              onClick={() => onWalkthrough!(selection.ids)}
              title="Walkthrough: turn this diagram into slides that reveal it one step at a time"
              className={`h-8 px-2.5 rounded-full flex items-center gap-1.5 text-xs font-semibold border shadow-lg ${
                isDarkMode ? 'bg-night-2 border-night-line text-zinc-100 hover:bg-night-3' : 'bg-paper border-sand-line text-ink hover:bg-cream'
              }`}
            >
              <Play className="w-3.5 h-3.5 text-brand-500" />
              Walkthrough
            </button>
          )}
        </div>
      )}

      {target && plan && barStyle && (
        <div data-ai-pen className={`absolute z-[56] rounded-xl border shadow-2xl p-3 ${panel}`} style={barStyle}>
          <div className="flex items-center gap-2 mb-2">
            <Sparkles className="w-4 h-4 text-brand-500 shrink-0" />
            <span className="text-xs font-bold">AI Pen</span>
            <span className={`font-mono text-[10px] truncate px-1.5 py-0.5 rounded border ${chipOff}`}>{label}</span>
            <div className="flex-1" />
            <span className={`font-mono text-[10px] truncate max-w-[120px] ${muted}`} title={`Writes with ${providerName}`}>{providerName}</span>
            <button onClick={close} title="Close (Esc)" className={`p-1 rounded-md ${chipOff} border-transparent`}>
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex flex-wrap gap-1 mb-2">
            {presets.map(p => {
              const Icon = PRESET_ICONS[p.id] ?? Sparkles;
              const label = p.id === 'translate' ? (addPlan?.rtlHint ? 'To English' : 'To Arabic') : p.label;
              return (
                <button
                  key={p.id}
                  onClick={() => runPreset(p)}
                  disabled={busy}
                  title={`${p.hint}${p.mode === 'replace' ? ' (replaces the selection)' : ''}. Anything typed below is added as extra detail.`}
                  className={`flex items-center gap-1 px-2 py-1 rounded-md border text-[11px] font-semibold disabled:opacity-50 ${
                    chipOff
                  }`}
                >
                  <Icon className="w-3 h-3 text-brand-500" />
                  {label}
                </button>
              );
            })}
          </div>

          <textarea
            autoFocus
            value={prompt}
            onChange={e => setPrompt(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                void submit();
              }
              if (e.key === 'Escape') {
                e.preventDefault();
                close();
              }
            }}
            disabled={busy}
            rows={2}
            placeholder={
              addPlan?.canReplace
                ? 'Or type an instruction (also adds detail to a quick action)'
                : !addPlan?.request.frame && !addPlan?.request.nearby
                  ? 'Type a topic or an instruction, e.g. Load balancers'
                  : 'Or type an instruction, e.g. Write a short introduction'
            }
            className={`w-full resize-none rounded-lg border px-2.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 ${field}`}
          />

          {!(choice === 'replace' && plan.mode === 'box') && (
            <div className="flex flex-wrap gap-1 mt-2">
              {PEN_FORMATS.map(f => (
                <button
                  key={f.id}
                  onClick={() => setFormat(f.id)}
                  disabled={busy}
                  className={`px-2 py-0.5 rounded-md border text-[11px] font-semibold ${format === f.id ? chipOn : chipOff}`}
                >
                  {f.name}
                </button>
              ))}
            </div>
          )}

          <div className="flex items-center gap-2 mt-2.5">
            {plan.canReplace && (
              <div className={`flex rounded-md border overflow-hidden text-[11px] font-semibold ${isDarkMode ? 'border-night-line' : 'border-sand-line'}`}>
                {(['auto', 'add', 'replace'] as const).map(m => (
                  <button
                    key={m}
                    onClick={() => setMode(m)}
                    disabled={busy}
                    title={
                      m === 'auto'
                        ? 'The AI decides from your prompt: rewrite the selection (longer, shorter, simpler…) or add new content'
                        : m === 'add'
                          ? 'Always add new content below'
                          : 'Always rewrite the selected text'
                    }
                    className={`px-2 py-1 whitespace-nowrap ${mode === m ? 'bg-brand-600 text-white' : chipOff + ' border-0'}`}
                  >
                    {m === 'auto' ? 'Auto' : m === 'add' ? 'Add' : 'Replace'}
                  </button>
                ))}
              </div>
            )}
            <div
              className={`flex rounded-md border overflow-hidden text-[11px] font-semibold ${isDarkMode ? 'border-night-line' : 'border-sand-line'}`}
              title="Length of new content (about 40 / 100 / 220 words). A length written in your prompt wins."
            >
              {PEN_LENGTHS.map(l => (
                <button
                  key={l.id}
                  onClick={() => setLength(l.id)}
                  disabled={busy}
                  className={`px-2 py-1 whitespace-nowrap ${length === l.id ? 'bg-brand-600 text-white' : chipOff + ' border-0'}`}
                >
                  {l.name}
                </button>
              ))}
            </div>
            <div className="flex-1" />
            <button
              onClick={() => void submit()}
              disabled={busy || !prompt.trim()}
              className="h-8 px-3 rounded-lg text-xs font-semibold flex items-center gap-1.5 text-white bg-brand-600 hover:bg-brand-700 disabled:opacity-50"
            >
              {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <PenLine className="w-3.5 h-3.5" />}
              {busy ? 'Writing…' : 'Write'}
            </button>
          </div>
          {error && <p className="mt-2 text-[11px] text-red-500">{error}</p>}
        </div>
      )}
    </>
  );
}
